import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    preferredIndustries: {
      type: [String],
      enum: ['Bollywood', 'Hollywood', 'Both'],
      default: ['Both'],
    },
    preferredLanguages: {
      type: [String],
      default: ['en', 'hi'],
    },
    favouriteGenres: {
      type: [String],
      default: [],
    },
    favouriteActors: {
      type: [String],
      default: [],
    },
    favouriteDirectors: {
      type: [String],
      default: [],
    },
    favouriteMovies: {
      type: [
        {
          tmdbId: { type: Number, required: true },
          title: { type: String, required: true },
          posterPath: { type: String, default: null },
        },
      ],
      default: [],
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    avatarUrl: this.avatarUrl,
    preferredIndustries: this.preferredIndustries,
    preferredLanguages: this.preferredLanguages,
    favouriteGenres: this.favouriteGenres,
    favouriteActors: this.favouriteActors,
    favouriteDirectors: this.favouriteDirectors,
    favouriteMovies: this.favouriteMovies,
    onboardingCompleted: this.onboardingCompleted,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);
