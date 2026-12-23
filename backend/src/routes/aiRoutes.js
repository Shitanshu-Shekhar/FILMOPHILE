import { Router } from 'express';
import {
  askFilmophile,
  askSchema,
  deleteConversation,
  findByMood,
  getChatHistory,
  getRecommendationHistory,
  matchSchema,
  matchTogether,
  moodFinderSchema,
} from '../controllers/aiController.js';
import { optionalAuth, protect } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/mood-finder', aiLimiter, optionalAuth, validateBody(moodFinderSchema), findByMood);
router.post('/ask', aiLimiter, optionalAuth, validateBody(askSchema), askFilmophile);
router.post('/match', aiLimiter, optionalAuth, validateBody(matchSchema), matchTogether);
router.get('/chat-history', protect, getChatHistory);
router.delete('/chat-history/:id', protect, deleteConversation);
router.get('/recommendations/history', protect, getRecommendationHistory);

export default router;
