import mongoose from 'mongoose';

export const FREE_MOVIE_CATEGORIES = [
  'bollywood',
  'hollywood',
  'hindi-dubbed',
  'south-indian',
  'regional',
  'punjabi',
  'tamil',
  'telugu',
  'malayalam',
  'kannada',
  'classic',
  'trending',
  'recently-added',
];

export const FREE_AVAILABILITY_TYPES = [
  'free', // Free to watch (no subscription, no ads)
  'free_with_ads', // Free with advertisements (AVOD / official YouTube / MX Player / etc.)
  'subscription_required', // Hidden from public Free Movies section
  'unavailable', // Hidden from public Free Movies section
];

const freeMovieSchema = new mongoose.Schema(
  {
    tmdbId: {
      type: Number,
      default: null,
      index: true,
    },
    imdbId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    imdbRating: {
      type: Number,
      default: null, // Verified via OMDb only — never fabricated
    },
    imdbRatingSource: {
      type: String,
      default: '',
    },
    sourceType: {
      type: String,
      enum: ['youtube', 'ott'],
      default: 'youtube',
      index: true,
    },
    youtubeVideoId: {
      type: String,
      default: undefined,
      sparse: true,
      unique: true,
      trim: true,
      index: true,
    },
    watchUrl: {
      type: String,
      default: '',
      trim: true,
    },
    platform: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    youtubeTitle: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: 2500,
    },
    overview: {
      type: String,
      default: '',
    },
    channelId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    channelName: {
      type: String,
      required: true,
      trim: true,
    },
    industry: {
      type: String,
      enum: ['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'Regional', 'World'],
      default: 'Bollywood',
      index: true,
    },
    language: {
      type: String,
      default: 'hi',
      trim: true,
      index: true,
    },
    originalLanguage: {
      type: String,
      default: '',
    },
    genre: {
      type: [String],
      default: [],
      index: true,
    },
    categories: {
      type: [String],
      enum: FREE_MOVIE_CATEGORIES,
      default: [],
      index: true,
    },
    releaseYear: {
      type: Number,
      default: null,
      index: true,
    },
    releaseDate: {
      type: String,
      default: '',
    },
    runtime: {
      type: Number,
      default: null, // minutes (TMDB)
    },
    youtubeDurationMinutes: {
      type: Number,
      default: null, // minutes (YouTube contentDetails)
    },
    rating: {
      type: Number,
      default: 0, // TMDB rating
    },
    posterUrl: {
      type: String,
      default: null,
    },
    backdropUrl: {
      type: String,
      default: null,
    },
    thumbnailUrl: {
      type: String,
      default: null,
    },
    viewCount: {
      type: Number,
      default: 0,
    },
    isRightsVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    isApproved: {
      type: Boolean,
      default: false,
      index: true,
    },
    isFree: {
      type: Boolean,
      default: false,
      index: true,
    },
    availabilityType: {
      type: String,
      enum: FREE_AVAILABILITY_TYPES,
      default: 'free_with_ads',
      index: true,
    },
    embeddable: {
      type: Boolean,
      default: true,
    },
    availableInIndia: {
      type: Boolean,
      default: true,
    },
    regionRestriction: {
      allowed: { type: [String], default: [] },
      blocked: { type: [String], default: [] },
    },
    availabilityStatus: {
      type: String,
      enum: ['available', 'region_blocked', 'private', 'deleted', 'embed_disabled', 'pending_review', 'rejected'],
      default: 'pending_review',
      index: true,
    },
    rightsNotes: {
      type: String,
      default: '',
      maxlength: 800,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastVerifiedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Public query fast compound index
freeMovieSchema.index({
  isApproved: 1,
  isRightsVerified: 1,
  isFree: 1,
  availabilityStatus: 1,
  availabilityType: 1,
  createdAt: -1,
});
freeMovieSchema.index({
  isApproved: 1,
  isRightsVerified: 1,
  isFree: 1,
  availabilityStatus: 1,
  availabilityType: 1,
  viewCount: -1,
  imdbRating: -1,
});
freeMovieSchema.index(
  { title: 'text', channelName: 'text', platform: 'text', overview: 'text' },
  { default_language: 'none', language_override: 'textSearchLanguage' }
);

export default mongoose.model('FreeMovie', freeMovieSchema);
