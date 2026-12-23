import { Router } from 'express';
import { details, featuredIndian, search, season, spotlight } from '../controllers/seriesController.js';

const router = Router();

router.get('/spotlight', spotlight);
router.get('/featured', featuredIndian);
router.get('/search', search);
router.get('/:tvId/season/:seasonNumber', season);
router.get('/:tvId', details);

export default router;
