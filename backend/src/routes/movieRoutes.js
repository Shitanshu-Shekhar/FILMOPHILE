import { Router } from 'express';
import {
  bollywood,
  discover,
  hiddenGems,
  hollywood,
  home,
  movieDetails,
  search,
  similar,
  trending,
  whereToWatch,
} from '../controllers/movieController.js';
import { optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get('/home', optionalAuth, home);
router.get('/bollywood', bollywood);
router.get('/hollywood', hollywood);
router.get('/discover', discover);
router.get('/trending', trending);
router.get('/hidden-gems', hiddenGems);
router.get('/search', optionalAuth, search);
router.get('/:tmdbId/where-to-watch', whereToWatch);
router.get('/:tmdbId/similar', similar);
router.get('/:tmdbId', optionalAuth, movieDetails);

export default router;
