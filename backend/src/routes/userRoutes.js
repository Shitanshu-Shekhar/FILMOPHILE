import { Router } from 'express';
import {
  feedbackSchema,
  getDashboard,
  getMovieDna,
  submitFeedback,
  updateProfile,
  updateProfileSchema,
} from '../controllers/userController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/dashboard', protect, getDashboard);
router.get('/movie-dna', protect, getMovieDna);
router.put('/profile', protect, validateBody(updateProfileSchema), updateProfile);
router.post('/feedback', protect, validateBody(feedbackSchema), submitFeedback);

export default router;
