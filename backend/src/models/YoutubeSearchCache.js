import mongoose from 'mongoose';

/**
 * Persistent 24-hour cache for YouTube Data API v3 search.list + videos.list responses.
 * Survives Vercel serverless cold starts and protects the 10,000-unit daily YouTube quota.
 */
const youtubeSearchCacheSchema = new mongoose.Schema(
  {
    cacheKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    queryUsed: {
      type: String,
      default: '',
    },
    nextPageToken: {
      type: String,
      default: null,
    },
    candidates: {
      type: Array,
      default: [],
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 }, // MongoDB TTL auto-cleanup
    },
  },
  { timestamps: true }
);

export default mongoose.model('YoutubeSearchCache', youtubeSearchCacheSchema);
