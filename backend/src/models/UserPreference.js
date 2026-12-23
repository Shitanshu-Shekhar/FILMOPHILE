import mongoose from 'mongoose';

const userPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    moods: {
      type: [String],
      default: [],
    },
    favouriteGenres: {
      type: [String],
      default: [],
    },
    preferredIndustries: {
      type: [String],
      default: ['Both'],
    },
    preferredLanguages: {
      type: [String],
      default: ['en', 'hi'],
    },
    preferredActors: {
      type: [String],
      default: [],
    },
    preferredDirectors: {
      type: [String],
      default: [],
    },
    storytellingStyles: {
      type: [String],
      default: [],
    },
    preferredDuration: {
      type: String,
      enum: ['any', 'short', 'medium', 'long'],
      default: 'any',
    },
    popularityPreference: {
      type: String,
      enum: ['any', 'popular', 'underrated'],
      default: 'any',
    },
    endingPreference: {
      type: String,
      enum: ['any', 'happy', 'unexpected', 'bittersweet'],
      default: 'any',
    },
    pacingPreference: {
      type: String,
      enum: ['any', 'slow', 'balanced', 'fast'],
      default: 'any',
    },
    minRating: {
      type: Number,
      min: 0,
      max: 10,
      default: 0,
    },
    searchHistory: {
      type: [
        {
          query: String,
          searchedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.model('UserPreference', userPreferenceSchema);
