import { z } from 'zod';
import { asyncHandler, AppError } from '../utils/errors.js';
import Watchlist from '../models/Watchlist.js';
import { upsertMovie } from '../services/movieSyncService.js';
import { getMovieDetails } from '../services/tmdbService.js';
import { buildImageUrl } from '../utils/movieFormatter.js';

export const addWatchlistSchema = z.object({
  tmdbId: z.number(),
  title: z.string().optional(),
  posterPath: z.string().nullable().optional(),
  backdropPath: z.string().nullable().optional(),
  releaseDate: z.string().optional(),
  genres: z.array(z.string()).optional(),
  rating: z.number().optional(),
  language: z.string().optional(),
  industry: z.string().optional(),
  note: z.string().max(280).optional(),
});

const serializeItem = (item) => {
  const m = item.movieId || {};
  return {
    id: item._id,
    tmdbId: item.tmdbId,
    note: item.note || '',
    addedAt: item.createdAt,
    title: m.title || 'Untitled',
    posterPath: m.posterPath || null,
    posterUrl: buildImageUrl(m.posterPath, 'w500'),
    backdropUrl: buildImageUrl(m.backdropPath, 'w1280'),
    releaseDate: m.releaseDate || '',
    releaseYear: m.releaseYear || (m.releaseDate ? Number(m.releaseDate.slice(0, 4)) : null),
    genres: m.genres || [],
    rating: m.rating || 0,
    ratingSource: 'TMDB',
    industry: m.industry || 'Other',
    language: m.language || '',
  };
};

export const getWatchlist = asyncHandler(async (req, res) => {
  const items = await Watchlist.find({ userId: req.user._id })
    .populate('movieId')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: items.map(serializeItem),
  });
});

export const getWatchlistIds = asyncHandler(async (req, res) => {
  const items = await Watchlist.find({ userId: req.user._id }).select('tmdbId').lean();
  res.json({
    success: true,
    data: items.map((i) => i.tmdbId),
  });
});

export const addToWatchlist = asyncHandler(async (req, res) => {
  const body = req.body;
  let movieData = body;

  if (!body.title) {
    try {
      movieData = await getMovieDetails(body.tmdbId);
    } catch {
      throw new AppError('Could not verify movie details for watchlist.', 400, 'MOVIE_LOOKUP_FAILED');
    }
  }

  const movieDoc = await upsertMovie(movieData);
  const item = await Watchlist.findOneAndUpdate(
    { userId: req.user._id, tmdbId: Number(body.tmdbId) },
    {
      $setOnInsert: {
        userId: req.user._id,
        movieId: movieDoc._id,
        tmdbId: Number(body.tmdbId),
      },
      $set: { note: body.note || '' },
    },
    { upsert: true, new: true }
  ).populate('movieId');

  res.status(201).json({
    success: true,
    data: serializeItem(item.toObject()),
  });
});

export const removeFromWatchlist = asyncHandler(async (req, res) => {
  const tmdbId = Number(req.params.tmdbId);
  await Watchlist.deleteOne({ userId: req.user._id, tmdbId });
  res.json({ success: true, message: 'Removed from watchlist.' });
});
