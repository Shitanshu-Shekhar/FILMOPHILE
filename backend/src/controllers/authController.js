import { z } from 'zod';
import { asyncHandler } from '../utils/errors.js';
import { loginUser, registerUser } from '../services/authService.js';
import User from '../models/User.js';
import UserPreference from '../models/UserPreference.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const onboardingSchema = z.object({
  preferredIndustries: z.array(z.enum(['Bollywood', 'Hollywood', 'Both'])).min(1).default(['Both']),
  favouriteGenres: z.array(z.string().trim().min(1)).default([]),
  favouriteActors: z.array(z.string().trim().min(1)).default([]),
  favouriteDirectors: z.array(z.string().trim().min(1)).default([]),
  favouriteMovies: z
    .array(
      z.object({
        tmdbId: z.number(),
        title: z.string(),
        posterPath: z.string().nullable().optional(),
      })
    )
    .default([]),
  preferredLanguages: z.array(z.string().trim().min(2).max(10)).default(['en', 'hi']),
});

export const register = asyncHandler(async (req, res) => {
  const { token, user } = await registerUser(req.body);
  res.status(201).json({ success: true, token, user });
});

export const login = asyncHandler(async (req, res) => {
  const { token, user } = await loginUser(req.body);
  res.json({ success: true, token, user });
});

export const logout = asyncHandler(async (req, res) => {
  // Stateless JWT logout; client clears token
  res.json({ success: true, message: 'Signed out successfully.' });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toSafeJSON() });
});

export const completeOnboarding = asyncHandler(async (req, res) => {
  const data = req.body;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        preferredIndustries: data.preferredIndustries,
        favouriteGenres: data.favouriteGenres,
        favouriteActors: data.favouriteActors,
        favouriteDirectors: data.favouriteDirectors,
        favouriteMovies: data.favouriteMovies,
        preferredLanguages: data.preferredLanguages,
        onboardingCompleted: true,
      },
    },
    { new: true }
  );

  await UserPreference.findOneAndUpdate(
    { userId: req.user._id },
    {
      $set: {
        preferredIndustries: data.preferredIndustries,
        favouriteGenres: data.favouriteGenres,
        preferredActors: data.favouriteActors,
        preferredDirectors: data.favouriteDirectors,
        preferredLanguages: data.preferredLanguages,
      },
    },
    { upsert: true }
  );

  res.json({ success: true, user: user.toSafeJSON() });
});
