import mongoose from 'mongoose';

const watchlistSchema = new mongoose.Schema(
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
    note: {
      type: String,
      maxlength: 280,
      default: '',
    },
  },
  { timestamps: true }
);

watchlistSchema.index({ userId: 1, movieId: 1 }, { unique: true });
watchlistSchema.index({ userId: 1, tmdbId: 1 }, { unique: true });
watchlistSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('Watchlist', watchlistSchema);
