import { Router } from 'express';
import {
  completeOnboarding,
  getMe,
  login,
  loginSchema,
  logout,
  onboardingSchema,
  register,
  registerSchema,
} from '../controllers/authController.js';
import { protect, requireDb } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/register', requireDb, authLimiter, validateBody(registerSchema), register);
router.post('/login', requireDb, authLimiter, validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.post('/onboarding', protect, validateBody(onboardingSchema), completeOnboarding);

export default router;
