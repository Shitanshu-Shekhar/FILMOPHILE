import mongoose from 'mongoose';

export const FREE_MOVIE_CATEGORIES = [
  'bollywood',
  'hollywood',
  'hindi-dubbed',
  'south-indian',
  'classic',
  'trending',
];

const freeMovieSchema = new mongoose.Schema(
  {
    tmdbId: {
      type: Number,
      required: true,
      index: true,
    },
    youtubeVideoId: {
      type: String,
      required: true,
      unique: true,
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
      required: true,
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
      enum: ['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'World'],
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
freeMovieSchema.index({ isApproved: 1, isRightsVerified: 1, isFree: 1, availabilityStatus: 1, createdAt: -1 });
freeMovieSchema.index(
  { title: 'text', channelName: 'text', overview: 'text' },
  { default_language: 'none', language_override: 'textSearchLanguage' }
);

export default mongoose.model('FreeMovie', freeMovieSchema);
