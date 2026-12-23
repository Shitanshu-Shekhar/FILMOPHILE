import { z } from 'zod';
import { asyncHandler } from '../utils/errors.js';
import Review from '../models/Review.js';
import { upsertMovie } from '../services/movieSyncService.js';
import { isDbReady } from '../config/db.js';

export const reviewSchema = z.object({
  rating: z.number().min(1).max(10),
  title: z.string().trim().max(120).optional().default(''),
  body: z.string().trim().min(4, 'Review must be at least 4 characters').max(1500),
  containsSpoilers: z.boolean().optional().default(false),
  movieTitle: z.string().optional(),
  posterPath: z.string().nullable().optional(),
});

export const getMovieReviews = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    return res.json({ success: true, data: { reviews: [], averageRating: null, count: 0 } });
  }
  const tmdbId = Number(req.params.tmdbId);
  const reviews = await Review.find({ tmdbId })
    .populate('userId', 'name')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const avg = reviews.length
    ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
    : null;

  return res.json({
    success: true,
    data: {
      reviews: reviews.map((r) => ({
        id: r._id,
        authorName: r.userId?.name || 'Filmophile Member',
        userId: r.userId?._id || null,
        rating: r.rating,
        title: r.title,
        body: r.body,
        containsSpoilers: r.containsSpoilers,
        createdAt: r.createdAt,
      })),
      averageRating: avg,
      count: reviews.length,
    },
  });
});

export const upsertReview = asyncHandler(async (req, res) => {
  const tmdbId = Number(req.params.tmdbId);
  const { rating, title, body, containsSpoilers, movieTitle, posterPath } = req.body;

  const movieDoc = await upsertMovie({
    tmdbId,
    title: movieTitle || `Movie ${tmdbId}`,
    posterPath: posterPath || null,
  });

  const review = await Review.findOneAndUpdate(
    { userId: req.user._id, tmdbId },
    {
      $set: {
        movieId: movieDoc?._id || null,
        rating,
        title,
        body,
        containsSpoilers,
      },
    },
    { upsert: true, new: true }
  ).populate('userId', 'name');

  res.status(201).json({
    success: true,
    data: {
      id: review._id,
      authorName: review.userId?.name || req.user.name,
      userId: req.user._id,
      rating: review.rating,
      title: review.title,
      body: review.body,
      containsSpoilers: review.containsSpoilers,
      createdAt: review.createdAt,
    },
  });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const tmdbId = Number(req.params.tmdbId);
  await Review.deleteOne({ userId: req.user._id, tmdbId });
  res.json({ success: true, message: 'Review deleted.' });
});
