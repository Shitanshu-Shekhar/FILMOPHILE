import { asyncHandler } from '../utils/errors.js';
import User from '../models/User.js';
import Movie from '../models/Movie.js';
import RecommendationHistory from '../models/RecommendationHistory.js';
import StreamingAvailability from '../models/StreamingAvailability.js';
import ApiEventLog from '../models/ApiEventLog.js';
import { tmdbCache, aiCache, streamingCache } from '../utils/cache.js';
import { isGeminiConfigured, isOmdbConfigured, isTmdbConfigured, isYoutubeConfigured } from '../config/env.js';

export const getAdminOverview = asyncHandler(async (req, res) => {
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    totalMoviesCached,
    totalRecommendations,
    topSearches,
    popularGenres,
    mostRecommended,
    aiUsage,
    recentErrors,
    streamingStats,
    recentActivity,
  ] = await Promise.all([
    User.countDocuments(),
    Movie.countDocuments(),
    RecommendationHistory.countDocuments(),
    ApiEventLog.aggregate([
      { $match: { eventType: 'search', query: { $ne: '' }, createdAt: { $gte: since30d } } },
      { $group: { _id: { $toLower: '$query' }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
      { $project: { _id: 0, query: '$_id', count: 1 } },
    ]),
    ApiEventLog.aggregate([
      { $match: { eventType: { $in: ['movie_view', 'recommendation'] }, createdAt: { $gte: since30d } } },
      { $unwind: '$genres' },
      { $group: { _id: '$genres', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
      { $project: { _id: 0, genre: '$_id', count: 1 } },
    ]),
    RecommendationHistory.aggregate([
      { $unwind: '$recommendations' },
      {
        $group: {
          _id: '$recommendations.tmdbId',
          title: { $first: '$recommendations.title' },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
      { $project: { _id: 0, tmdbId: '$_id', title: 1, count: 1 } },
    ]),
    ApiEventLog.aggregate([
      { $match: { eventType: 'ai_call', createdAt: { $gte: since30d } } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          avgLatencyMs: { $avg: '$latencyMs' },
        },
      },
    ]),
    ApiEventLog.find({ eventType: 'api_error' })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean(),
    StreamingAvailability.aggregate([
      {
        $group: {
          _id: '$availabilityType',
          count: { $sum: 1 },
          latestVerified: { $max: '$lastVerifiedAt' },
        },
      },
    ]),
    ApiEventLog.find({ eventType: { $in: ['search', 'recommendation', 'movie_view'] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  res.json({
    success: true,
    data: {
      summary: {
        totalUsers,
        totalMoviesCached,
        totalRecommendations,
        totalStreamingRecords: streamingStats.reduce((s, x) => s + x.count, 0),
      },
      integrations: {
        tmdb: isTmdbConfigured(),
        gemini: isGeminiConfigured(),
        omdb: isOmdbConfigured(),
        youtube: isYoutubeConfigured(),
      },
      caches: {
        tmdb: tmdbCache.getStats(),
        ai: aiCache.getStats(),
        streaming: streamingCache.getStats(),
      },
      topSearches,
      popularGenres,
      mostRecommended,
      aiUsage,
      recentErrors,
      streamingStats,
      recentActivity,
    },
  });
});
