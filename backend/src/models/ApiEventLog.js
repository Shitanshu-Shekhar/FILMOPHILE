import mongoose from 'mongoose';

const apiEventLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: ['search', 'ai_call', 'api_error', 'recommendation', 'streaming_lookup', 'movie_view'],
      required: true,
      index: true,
    },
    service: {
      type: String,
      enum: ['tmdb', 'gemini', 'omdb', 'youtube', 'backend', 'auth'],
      default: 'backend',
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    query: {
      type: String,
      default: '',
      maxlength: 300,
    },
    tmdbId: {
      type: Number,
      default: null,
    },
    movieTitle: {
      type: String,
      default: '',
    },
    genres: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['success', 'error', 'fallback'],
      default: 'success',
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    errorMessage: {
      type: String,
      default: '',
      maxlength: 500,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

apiEventLogSchema.index({ eventType: 1, createdAt: -1 });
apiEventLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 60 }); // 60 day TTL

export default mongoose.model('ApiEventLog', apiEventLogSchema);
