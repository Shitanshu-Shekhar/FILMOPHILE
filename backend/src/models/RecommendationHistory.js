import mongoose from 'mongoose';

const recommendationHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    source: {
      type: String,
      enum: ['mood_finder', 'ask_filmophile', 'movie_match', 'home_personalized'],
      default: 'mood_finder',
    },
    inputPreferences: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    interpretedIntent: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    recommendedMovieIds: {
      type: [Number], // TMDB IDs (verified)
      default: [],
    },
    recommendations: {
      type: [
        {
          tmdbId: Number,
          title: String,
          posterPath: String,
          matchScore: Number,
          explanation: String,
        },
      ],
      default: [],
    },
    engineUsed: {
      type: String,
      enum: ['gemini', 'hybrid_fallback'],
      default: 'hybrid_fallback',
    },
  },
  { timestamps: true }
);

recommendationHistorySchema.index({ userId: 1, createdAt: -1 });
recommendationHistorySchema.index({ createdAt: -1 });

export default mongoose.model('RecommendationHistory', recommendationHistorySchema);
