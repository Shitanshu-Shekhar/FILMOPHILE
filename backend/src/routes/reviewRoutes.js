import { Router } from 'express';
import {
  deleteReview,
  getMovieReviews,
  reviewSchema,
  upsertReview,
} from '../controllers/reviewController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/:tmdbId', getMovieReviews);
router.post('/:tmdbId', protect, validateBody(reviewSchema), upsertReview);
router.delete('/:tmdbId', protect, deleteReview);

export default router;
