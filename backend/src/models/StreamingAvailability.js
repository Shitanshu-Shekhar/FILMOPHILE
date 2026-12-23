import mongoose from 'mongoose';

const streamingAvailabilitySchema = new mongoose.Schema(
  {
    movieId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Movie',
      default: null,
    },
    tmdbId: {
      type: Number,
      required: true,
      index: true,
    },
    country: {
      type: String,
      required: true,
      uppercase: true,
      default: 'IN',
    },
    providerName: {
      type: String,
      required: true,
    },
    providerId: {
      type: Number,
      default: null,
    },
    logoUrl: {
      type: String,
      default: null,
    },
    providerType: {
      type: String,
      enum: ['youtube', 'ott', 'store', 'other'],
      default: 'ott',
    },
    officialUrl: {
      type: String,
      default: null,
    },
    availabilityType: {
      type: String,
      enum: ['free', 'subscription', 'rent', 'buy'],
      required: true,
    },
    lastVerifiedAt: {
      type: Date,
      default: Date.now,
    },
    verificationSource: {
      type: String,
      enum: ['TMDB Watch Providers', 'YouTube Data API v3', 'manual_verified'],
      required: true,
    },
  },
  { timestamps: true }
);

streamingAvailabilitySchema.index({ tmdbId: 1, country: 1, providerName: 1, availabilityType: 1 }, { unique: true });
streamingAvailabilitySchema.index({ lastVerifiedAt: -1 });

export default mongoose.model('StreamingAvailability', streamingAvailabilitySchema);
