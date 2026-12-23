import { Router } from 'express';
import {
  addToWatchlist,
  addWatchlistSchema,
  getWatchlist,
  getWatchlistIds,
  removeFromWatchlist,
} from '../controllers/watchlistController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/', protect, getWatchlist);
router.get('/ids', protect, getWatchlistIds);
router.post('/', protect, validateBody(addWatchlistSchema), addToWatchlist);
router.delete('/:tmdbId', protect, removeFromWatchlist);

export default router;
