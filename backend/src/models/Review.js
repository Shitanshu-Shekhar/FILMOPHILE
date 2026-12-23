import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tmdbId: {
      type: Number,
      required: true,
      index: true,
    },
    movieId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Movie',
      default: null,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    body: {
      type: String,
      trim: true,
      required: true,
      minlength: 4,
      maxlength: 1500,
    },
    containsSpoilers: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ userId: 1, tmdbId: 1 }, { unique: true });
reviewSchema.index({ tmdbId: 1, createdAt: -1 });

export default mongoose.model('Review', reviewSchema);
