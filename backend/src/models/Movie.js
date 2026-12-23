import mongoose from 'mongoose';

const movieSchema = new mongoose.Schema(
  {
    tmdbId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    imdbId: {
      type: String,
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    overview: {
      type: String,
      default: '',
    },
    posterPath: {
      type: String,
      default: null,
    },
    backdropPath: {
      type: String,
      default: null,
    },
    releaseDate: {
      type: String,
      default: '',
    },
    releaseYear: {
      type: Number,
      default: null,
      index: true,
    },
    genres: {
      type: [String],
      default: [],
      index: true,
    },
    language: {
      type: String,
      default: '',
      index: true,
    },
    originCountries: {
      type: [String],
      default: [],
    },
    industry: {
      type: String,
      enum: ['Bollywood', 'Hollywood', 'World', 'Other'],
      default: 'Other',
      index: true,
    },
    rating: {
      type: Number,
      default: 0,
    },
    imdbRating: {
      type: Number,
      default: null,
    },
    voteCount: {
      type: Number,
      default: 0,
    },
    popularity: {
      type: Number,
      default: 0,
    },
    runtime: {
      type: Number,
      default: null,
    },
    directors: {
      type: [String],
      default: [],
    },
    cast: {
      type: [String],
      default: [],
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

movieSchema.index(
  { title: 'text', overview: 'text' },
  { default_language: 'none', language_override: 'textSearchLanguage' }
);
movieSchema.index({ industry: 1, rating: -1 });

export default mongoose.model('Movie', movieSchema);
