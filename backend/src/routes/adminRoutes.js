import { Router } from 'express';
import { getAdminOverview } from '../controllers/adminController.js';
import {
  addChannelSchema,
  adminAddChannel,
  adminCreateFreeMovie,
  adminDeleteChannel,
  adminDeleteFreeMovie,
  adminDiscoverChannelMovies,
  adminInspectYoutubeUrl,
  adminListChannels,
  adminListFreeMovies,
  adminRecheckFreeMovie,
  adminToggleChannel,
  adminUpdateFreeMovie,
  createFreeMovieSchema,
  discoverChannelSchema,
  inspectUrlSchema,
  updateFreeMovieSchema,
} from '../controllers/freeMovieController.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/overview', protect, requireAdmin, getAdminOverview);

// Authorized YouTube channel management
router.get('/channels', protect, requireAdmin, adminListChannels);
router.post('/channels', protect, requireAdmin, validateBody(addChannelSchema), adminAddChannel);
router.patch('/channels/:id/toggle', protect, requireAdmin, adminToggleChannel);
router.delete('/channels/:id', protect, requireAdmin, adminDeleteChannel);

// Free movie discovery, rights verification & moderation
router.get('/free-movies', protect, requireAdmin, adminListFreeMovies);
router.post('/free-movies/inspect', protect, requireAdmin, validateBody(inspectUrlSchema), adminInspectYoutubeUrl);
router.post('/free-movies/discover', protect, requireAdmin, validateBody(discoverChannelSchema), adminDiscoverChannelMovies);
router.post('/free-movies', protect, requireAdmin, validateBody(createFreeMovieSchema), adminCreateFreeMovie);
router.patch('/free-movies/:id', protect, requireAdmin, validateBody(updateFreeMovieSchema), adminUpdateFreeMovie);
router.post('/free-movies/:id/recheck', protect, requireAdmin, adminRecheckFreeMovie);
router.delete('/free-movies/:id', protect, requireAdmin, adminDeleteFreeMovie);

export default router;
