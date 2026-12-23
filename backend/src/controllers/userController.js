import { z } from 'zod';
import { asyncHandler } from '../utils/errors.js';
import User from '../models/User.js';
import UserPreference from '../models/UserPreference.js';
import WatchHistory from '../models/WatchHistory.js';
import RecommendationHistory from '../models/RecommendationHistory.js';
import { computeMovieDna } from '../services/preferenceService.js';
import { upsertMovie } from '../services/movieSyncService.js';
import { buildImageUrl } from '../utils/movieFormatter.js';

export const feedbackSchema = z.object({
  tmdbId: z.number(),
  feedback: z.enum(['like', 'dislike', 'watched', 'not_interested']),
  userRating: z.number().min(1).max(10).optional(),
  movie: z
    .object({
      tmdbId: z.number(),
      title: z.string(),
      posterPath: z.string().nullable().optional(),
      backdropPath: z.string().nullable().optional(),
      releaseDate: z.string().optional(),
      genres: z.array(z.string()).optional(),
      rating: z.number().optional(),
      voteCount: z.number().optional(),
      language: z.string().optional(),
      industry: z.string().optional(),
      runtime: z.number().nullable().optional(),
    })
    .optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferredIndustries: z.array(z.enum(['Bollywood', 'Hollywood', 'Both'])).optional(),
  preferredLanguages: z.array(z.string()).optional(),
  favouriteGenres: z.array(z.string()).optional(),
  favouriteActors: z.array(z.string()).optional(),
  favouriteDirectors: z.array(z.string()).optional(),
  preferredDuration: z.enum(['any', 'short', 'medium', 'long']).optional(),
  popularityPreference: z.enum(['any', 'popular', 'underrated']).optional(),
  endingPreference: z.enum(['any', 'happy', 'unexpected', 'bittersweet']).optional(),
  pacingPreference: z.enum(['any', 'slow', 'balanced', 'fast']).optional(),
});

const serializeHistoryMovie = (entry) => {
  const m = entry.movieId || {};
  return {
    tmdbId: entry.tmdbId,
    title: m.title || 'Untitled',
    posterPath: m.posterPath || null,
    posterUrl: buildImageUrl(m.posterPath, 'w500'),
    releaseYear: m.releaseYear || (m.releaseDate ? Number(m.releaseDate.slice(0, 4)) : null),
    genres: m.genres || [],
    rating: m.rating || 0,
    industry: m.industry || 'Other',
    feedback: entry.feedback,
    userRating: entry.userRating,
    watchedAt: entry.watchedAt,
    eventType: entry.eventType,
  };
};

export const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [dna, recentHistory, recHistory, prefs] = await Promise.all([
    computeMovieDna(userId),
    WatchHistory.find({ userId }).populate('movieId').sort({ watchedAt: -1 }).limit(30).lean(),
    RecommendationHistory.find({ userId }).sort({ createdAt: -1 }).limit(10).lean(),
    UserPreference.findOne({ userId }).lean(),
  ]);

  res.json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
      preferences: prefs,
      movieDna: dna,
      recentlyViewed: recentHistory.slice(0, 12).map(serializeHistoryMovie),
      watchedMovies: recentHistory.filter((h) => h.feedback === 'watched').map(serializeHistoryMovie),
      likedMovies: recentHistory.filter((h) => h.feedback === 'like').map(serializeHistoryMovie),
      recommendationHistory: recHistory,
    },
  });
});

export const getMovieDna = asyncHandler(async (req, res) => {
  const dna = await computeMovieDna(req.user._id);
  res.json({ success: true, data: dna });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const body = req.body;
  const userSet = {};
  if (body.name) userSet.name = body.name;
  if (body.preferredIndustries) userSet.preferredIndustries = body.preferredIndustries;
  if (body.preferredLanguages) userSet.preferredLanguages = body.preferredLanguages;
  if (body.favouriteGenres) userSet.favouriteGenres = body.favouriteGenres;
  if (body.favouriteActors) userSet.favouriteActors = body.favouriteActors;
  if (body.favouriteDirectors) userSet.favouriteDirectors = body.favouriteDirectors;

  const user = await User.findByIdAndUpdate(req.user._id, { $set: userSet }, { new: true });

  await UserPreference.findOneAndUpdate(
    { userId: req.user._id },
    {
      $set: {
        ...(body.preferredIndustries ? { preferredIndustries: body.preferredIndustries } : {}),
        ...(body.preferredLanguages ? { preferredLanguages: body.preferredLanguages } : {}),
        ...(body.favouriteGenres ? { favouriteGenres: body.favouriteGenres } : {}),
        ...(body.favouriteActors ? { preferredActors: body.favouriteActors } : {}),
        ...(body.favouriteDirectors ? { preferredDirectors: body.favouriteDirectors } : {}),
        ...(body.preferredDuration ? { preferredDuration: body.preferredDuration } : {}),
        ...(body.popularityPreference ? { popularityPreference: body.popularityPreference } : {}),
        ...(body.endingPreference ? { endingPreference: body.endingPreference } : {}),
        ...(body.pacingPreference ? { pacingPreference: body.pacingPreference } : {}),
      },
    },
    { upsert: true }
  );

  res.json({ success: true, user: user.toSafeJSON() });
});

export const submitFeedback = asyncHandler(async (req, res) => {
  const { tmdbId, feedback, userRating, movie } = req.body;
  const movieDoc = await upsertMovie(movie || { tmdbId, title: `Movie ${tmdbId}` });

  const entry = await WatchHistory.findOneAndUpdate(
    { userId: req.user._id, tmdbId },
    {
      $set: {
        movieId: movieDoc._id,
        feedback,
        eventType: feedback === 'watched' ? 'watched' : 'feedback',
        watchedAt: new Date(),
        ...(userRating !== undefined ? { userRating } : {}),
      },
    },
    { upsert: true, new: true }
  );

  res.json({ success: true, data: entry });
});
