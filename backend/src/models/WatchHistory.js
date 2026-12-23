import mongoose from 'mongoose';

const watchHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    movieId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Movie',
      required: true,
    },
    tmdbId: {
      type: Number,
      required: true,
    },
    watchedAt: {
      type: Date,
      default: Date.now,
    },
    eventType: {
      type: String,
      enum: ['viewed', 'watched', 'feedback'],
      default: 'viewed',
    },
    feedback: {
      type: String,
      enum: ['like', 'dislike', 'watched', 'not_interested', null],
      default: null,
    },
    userRating: {
      type: Number,
      min: 1,
      max: 10,
      default: null,
    },
  },
  { timestamps: true }
);

watchHistorySchema.index({ userId: 1, tmdbId: 1 }, { unique: true });
watchHistorySchema.index({ userId: 1, watchedAt: -1 });
watchHistorySchema.index({ userId: 1, feedback: 1 });

export default mongoose.model('WatchHistory', watchHistorySchema);
