import { z } from 'zod';
import { asyncHandler } from '../utils/errors.js';
import {
  generateMoodRecommendations,
  handleAskFilmophile,
  matchTwoUsers,
} from '../services/recommendationService.js';
import ChatConversation from '../models/ChatConversation.js';
import RecommendationHistory from '../models/RecommendationHistory.js';
import { isDbReady } from '../config/db.js';
import { isGeminiConfigured } from '../config/env.js';

export const moodFinderSchema = z.object({
  moods: z.array(z.string()).default([]),
  industry: z.enum(['Bollywood', 'Hollywood', 'Both']).default('Both'),
  genres: z.array(z.string()).default([]),
  language: z.string().optional().default(''),
  minRating: z.union([z.number(), z.string()]).optional(),
  yearFrom: z.union([z.number(), z.string()]).optional(),
  yearTo: z.union([z.number(), z.string()]).optional(),
  duration: z.enum(['any', 'short', 'medium', 'long']).optional().default('any'),
  actor: z.string().optional().default(''),
  director: z.string().optional().default(''),
  era: z.enum(['any', 'classic', 'modern']).optional().default('any'),
  popularityPreference: z.enum(['any', 'popular', 'underrated']).optional().default('any'),
  endingPreference: z.enum(['any', 'happy', 'unexpected', 'bittersweet']).optional().default('any'),
  pacingPreference: z.enum(['any', 'slow', 'balanced', 'fast']).optional().default('any'),
  prompt: z.string().max(800).optional().default(''),
});

export const askSchema = z.object({
  message: z.string().trim().min(2, 'Please type a movie question').max(600),
  conversationId: z.string().optional(),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() }))
    .optional()
    .default([]),
});

export const matchSchema = z.object({
  personA: z.object({
    name: z.string().trim().min(1).max(40).default('Person 1'),
    genres: z.array(z.string()).default([]),
    industry: z.enum(['Bollywood', 'Hollywood', 'Both']).default('Both'),
    moods: z.array(z.string()).default([]),
  }),
  personB: z.object({
    name: z.string().trim().min(1).max(40).default('Person 2'),
    genres: z.array(z.string()).default([]),
    industry: z.enum(['Bollywood', 'Hollywood', 'Both']).default('Both'),
    moods: z.array(z.string()).default([]),
  }),
});

export const findByMood = asyncHandler(async (req, res) => {
  const result = await generateMoodRecommendations(req.body, req.user?._id || null);
  res.json({
    success: true,
    geminiConfigured: isGeminiConfigured(),
    data: result,
  });
});

export const askFilmophile = asyncHandler(async (req, res) => {
  const { message, conversationId, history } = req.body;
  let conversation = null;
  let effectiveHistory = history;

  if (req.user && isDbReady()) {
    if (conversationId) {
      conversation = await ChatConversation.findOne({ _id: conversationId, userId: req.user._id });
    }
    if (!conversation) {
      conversation = await ChatConversation.create({
        userId: req.user._id,
        title: message.slice(0, 60),
        messages: [],
      });
    } else if (conversation.messages.length > 0) {
      effectiveHistory = conversation.messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));
    }
  }

  const response = await handleAskFilmophile({
    message,
    history: effectiveHistory,
    userId: req.user?._id || null,
  });

  if (conversation) {
    conversation.messages.push(
      { role: 'user', content: message },
      {
        role: 'assistant',
        content: response.reply,
        movies: response.movies,
        engineUsed: response.engineUsed,
      }
    );
    await conversation.save();
  }

  res.json({
    success: true,
    geminiConfigured: isGeminiConfigured(),
    data: {
      ...response,
      conversationId: conversation?._id || null,
    },
  });
});

export const getChatHistory = asyncHandler(async (req, res) => {
  const conversations = await ChatConversation.find({ userId: req.user._id })
    .sort({ updatedAt: -1 })
    .limit(15)
    .lean();
  res.json({ success: true, data: conversations });
});

export const deleteConversation = asyncHandler(async (req, res) => {
  await ChatConversation.deleteOne({ _id: req.params.id, userId: req.user._id });
  res.json({ success: true, message: 'Conversation deleted.' });
});

export const matchTogether = asyncHandler(async (req, res) => {
  const result = await matchTwoUsers({
    personA: req.body.personA,
    personB: req.body.personB,
    userId: req.user?._id || null,
  });
  res.json({
    success: true,
    geminiConfigured: isGeminiConfigured(),
    data: result,
  });
});

export const getRecommendationHistory = asyncHandler(async (req, res) => {
  const items = await RecommendationHistory.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  res.json({ success: true, data: items });
});
