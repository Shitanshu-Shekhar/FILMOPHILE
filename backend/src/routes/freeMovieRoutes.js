import { Router } from 'express';
import {
  dynamicYoutubeSearch,
  getPublicCategoryShelves,
  getPublicFreeMovieById,
  getSearchSuggestions,
  listPublicFreeMovies,
  verifyPublicMovieAvailability,
} from '../controllers/freeMovieController.js';

const router = Router();

router.get('/', listPublicFreeMovies);
router.get('/categories', getPublicCategoryShelves);
router.get('/youtube-search', dynamicYoutubeSearch);
router.get('/suggestions', getSearchSuggestions);
router.get('/:id', getPublicFreeMovieById);
router.post('/:id/verify-availability', verifyPublicMovieAvailability);

export default router;
