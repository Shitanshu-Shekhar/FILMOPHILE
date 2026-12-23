import { Router } from 'express';
import { getAdminOverview } from '../controllers/adminController.js';
import { protect, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/overview', protect, requireAdmin, getAdminOverview);

export default router;
