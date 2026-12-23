import { z } from 'zod';
import mongoose from 'mongoose';
import { asyncHandler, AppError } from '../utils/errors.js';
import FreeMovie, { FREE_MOVIE_CATEGORIES } from '../models/FreeMovie.js';
import AuthorizedChannel from '../models/AuthorizedChannel.js';
import { isDbReady } from '../config/db.js';
import { isYoutubeConfigured } from '../config/env.js';
import {
  discoverFromAuthorizedChannel,
  dynamicSearchYoutubeMovies,
  extractYoutubeVideoId,
  fetchTmdbSnapshot,
  inspectYoutubeVideo,
  lookupYoutubeChannel,
  suggestTmdbMatches,
} from '../services/youtubeService.js';
import { getMovieDetails } from '../services/tmdbService.js';
import { safeLogEvent } from '../services/analyticsService.js';

// Strict public visibility gate: NEVER surface unverified, unapproved, non-free, or unavailable videos!
const PUBLIC_FILTER = {
  isApproved: true,
  isRightsVerified: true,
  isFree: true,
  availabilityStatus: { $in: ['available', 'embed_disabled'] },
};

const inferCategories = ({ industry, language, releaseYear, existing = [] }) => {
  const cats = new Set(existing.filter((c) => FREE_MOVIE_CATEGORIES.includes(c)));
  if (industry === 'Bollywood') cats.add('bollywood');
  if (industry === 'Hollywood') cats.add('hollywood');
  if (industry === 'Hindi Dubbed') cats.add('hindi-dubbed');
  if (industry === 'South Indian' || ['ta', 'te', 'ml', 'kn'].includes(language)) cats.add('south-indian');
  if (releaseYear && releaseYear <= 2005) cats.add('classic');
  return [...cats];
};

// ===================== PUBLIC ENDPOINTS =====================

export const listPublicFreeMovies = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    return res.json({
      success: true,
      data: { page: 1, totalPages: 1, totalResults: 0, results: [], youtubeConfigured: isYoutubeConfigured() },
    });
  }

  const {
    category,
    industry,
    language,
    genre,
    yearFrom,
    yearTo,
    duration,
    search,
    sortBy = 'newest',
    page = 1,
    limit = 20,
  } = req.query;

  const query = { ...PUBLIC_FILTER };
  if (category && FREE_MOVIE_CATEGORIES.includes(category)) {
    query.categories = category;
  }
  if (industry && industry !== 'All') {
    query.industry = industry;
  }
  if (language) {
    query.language = String(language).trim();
  }
  if (genre) {
    query.genre = { $regex: new RegExp(`^${String(genre).trim()}$`, 'i') };
  }
  if (yearFrom || yearTo) {
    query.releaseYear = {};
    if (yearFrom) query.releaseYear.$gte = Number(yearFrom);
    if (yearTo) query.releaseYear.$lte = Number(yearTo);
  }
  if (duration === 'short') {
    query.$or = [{ runtime: { $lte: 110 } }, { youtubeDurationMinutes: { $lte: 110 } }];
  } else if (duration === 'medium') {
    query.$or = [
      { runtime: { $gte: 100, $lte: 150 } },
      { youtubeDurationMinutes: { $gte: 100, $lte: 150 } },
    ];
  } else if (duration === 'long') {
    query.$or = [{ runtime: { $gte: 145 } }, { youtubeDurationMinutes: { $gte: 145 } }];
  }
  if (search && String(search).trim()) {
    const safe = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$and = [
      {
        $or: [
          { title: { $regex: safe, $options: 'i' } },
          { channelName: { $regex: safe, $options: 'i' } },
          { genre: { $regex: safe, $options: 'i' } },
        ],
      },
    ];
  }

  let sort = { createdAt: -1 };
  if (sortBy === 'trending') sort = { viewCount: -1, rating: -1 };
  else if (sortBy === 'rating') sort = { rating: -1, viewCount: -1 };
  else if (sortBy === 'year_desc') sort = { releaseYear: -1 };
  else if (sortBy === 'year_asc') sort = { releaseYear: 1 };
  else if (sortBy === 'title') sort = { title: 1 };

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(48, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * pageSize;

  const [results, totalResults] = await Promise.all([
    FreeMovie.find(query).sort(sort).skip(skip).limit(pageSize).lean(),
    FreeMovie.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      page: pageNum,
      totalPages: Math.max(1, Math.ceil(totalResults / pageSize)),
      totalResults,
      results,
      youtubeConfigured: isYoutubeConfigured(),
    },
  });
});

export const getPublicCategoryShelves = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    return res.json({
      success: true,
      data: {
        youtubeConfigured: isYoutubeConfigured(),
        totalApproved: 0,
        categories: {
          bollywood: [],
          hollywood: [],
          hindiDubbed: [],
          southIndian: [],
          classic: [],
          trending: [],
        },
      },
    });
  }

  const [bollywood, hollywood, hindiDubbed, southIndian, classic, trending, totalApproved] = await Promise.all([
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'bollywood' }).sort({ viewCount: -1, createdAt: -1 }).limit(12).lean(),
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'hollywood' }).sort({ viewCount: -1, createdAt: -1 }).limit(12).lean(),
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'hindi-dubbed' }).sort({ viewCount: -1, createdAt: -1 }).limit(12).lean(),
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'south-indian' }).sort({ viewCount: -1, createdAt: -1 }).limit(12).lean(),
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'classic' }).sort({ rating: -1, releaseYear: 1 }).limit(12).lean(),
    FreeMovie.find(PUBLIC_FILTER).sort({ viewCount: -1, rating: -1 }).limit(12).lean(),
    FreeMovie.countDocuments(PUBLIC_FILTER),
  ]);

  res.json({
    success: true,
    data: {
      youtubeConfigured: isYoutubeConfigured(),
      totalApproved,
      categories: { bollywood, hollywood, hindiDubbed, southIndian, classic, trending },
    },
  });
});

export const dynamicYoutubeSearch = asyncHandler(async (req, res) => {
  const { q = '', pageToken = '', industry = '', language = '', genre = '', yearFrom = '', yearTo = '', duration = '' } = req.query;
  const query = String(q).trim();
  if (query.length < 2) {
    return res.json({
      success: true,
      data: { verified: [], unverified: [], nextPageToken: null, totalResults: 0, queryUsed: '' },
    });
  }

  let authorizedChannelIds = new Set();
  const verifiedFreeByVideoId = new Map();

  if (isDbReady()) {
    const [channels, approvedDocs] = await Promise.all([
      AuthorizedChannel.find({ isAuthorized: true }).select('channelId').lean(),
      FreeMovie.find(PUBLIC_FILTER).lean(),
    ]);
    authorizedChannelIds = new Set(channels.map((c) => c.channelId));
    for (const doc of approvedDocs) {
      verifiedFreeByVideoId.set(doc.youtubeVideoId, doc);
    }
  }

  const data = await dynamicSearchYoutubeMovies({
    query,
    pageToken: String(pageToken || ''),
    industry: industry === 'All' ? '' : String(industry || ''),
    language: String(language || ''),
    genre: String(genre || ''),
    yearFrom: String(yearFrom || ''),
    yearTo: String(yearTo || ''),
    duration: String(duration || ''),
    authorizedChannelIds,
    verifiedFreeByVideoId,
    country: 'IN',
  });

  safeLogEvent({
    eventType: 'search',
    service: 'youtube',
    query,
    status: 'success',
    metadata: { verified: data.verified.length, unverified: data.unverified.length },
  });

  return res.json({ success: true, data });
});

export const getSearchSuggestions = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!isDbReady() || q.length < 2) {
    return res.json({ success: true, data: [] });
  }
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const items = await FreeMovie.find({
    ...PUBLIC_FILTER,
    $or: [
      { title: { $regex: safe, $options: 'i' } },
      { channelName: { $regex: safe, $options: 'i' } },
    ],
  })
    .select('title releaseYear posterUrl thumbnailUrl youtubeVideoId tmdbId industry channelName rating')
    .limit(6)
    .lean();

  res.json({ success: true, data: items });
});

export const getPublicFreeMovieById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let lookup = null;

  if (mongoose.Types.ObjectId.isValid(id)) {
    lookup = { _id: id };
  } else if (/^\d+$/.test(id)) {
    lookup = { tmdbId: Number(id) };
  } else {
    lookup = { youtubeVideoId: id };
  }

  const movie = await FreeMovie.findOne({
    ...lookup,
    isApproved: true,
    isRightsVerified: true,
    isFree: true,
  }).lean();

  if (!movie) {
    throw new AppError('Verified free movie not found or not currently approved.', 404, 'FREE_MOVIE_NOT_FOUND');
  }

  // Enrich with fresh TMDB metadata (cached in backend)
  let tmdbDetails = null;
  try {
    tmdbDetails = await getMovieDetails(movie.tmdbId);
  } catch {
    tmdbDetails = null;
  }

  // Related verified free movies matching genre or industry
  const related = await FreeMovie.find({
    ...PUBLIC_FILTER,
    _id: { $ne: movie._id },
    $or: [
      ...(movie.genre?.length ? [{ genre: { $in: movie.genre } }] : []),
      { industry: movie.industry },
    ],
  })
    .sort({ viewCount: -1, rating: -1 })
    .limit(8)
    .lean();

  res.json({
    success: true,
    data: {
      movie,
      tmdbDetails,
      related,
      youtubeUrl: `https://www.youtube.com/watch?v=${movie.youtubeVideoId}`,
    },
  });
});

export const verifyPublicMovieAvailability = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const movie = mongoose.Types.ObjectId.isValid(id)
    ? await FreeMovie.findById(id)
    : await FreeMovie.findOne({ youtubeVideoId: id });

  if (!movie) throw new AppError('Movie not found.', 404, 'NOT_FOUND');

  // Re-check at most once every 30 minutes to protect YouTube API quota
  const ageMs = Date.now() - new Date(movie.lastVerifiedAt || 0).getTime();
  if (!isYoutubeConfigured() || ageMs < 30 * 60 * 1000) {
    return res.json({ success: true, data: movie, rechecked: false });
  }

  const info = await inspectYoutubeVideo(movie.youtubeVideoId, 'IN', true);
  movie.availabilityStatus = info.availabilityStatus;
  movie.embeddable = info.embeddable;
  movie.availableInIndia = info.availableInIndia;
  movie.regionRestriction = info.regionRestriction;
  if (info.viewCount) movie.viewCount = info.viewCount;
  movie.lastVerifiedAt = new Date();
  await movie.save();

  res.json({ success: true, data: movie, rechecked: true });
});

// ===================== ADMIN ENDPOINTS =====================

export const addChannelSchema = z.object({
  channelInput: z.string().trim().min(2, 'Enter a YouTube channel ID, @handle, or URL'),
  industry: z.enum(['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'Classic', 'Mixed']).default('Mixed'),
  rightsNotes: z.string().max(600).optional().default(''),
  channelName: z.string().optional(),
});

export const inspectUrlSchema = z.object({
  youtubeUrl: z.string().trim().min(5, 'Paste a YouTube movie URL or video ID'),
});

export const createFreeMovieSchema = z.object({
  youtubeUrl: z.string().trim().min(5),
  tmdbId: z.number().int().positive('Please match a valid TMDB movie'),
  industry: z.enum(['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'World']).default('Bollywood'),
  language: z.string().trim().min(2).max(12).optional(),
  categories: z.array(z.enum(FREE_MOVIE_CATEGORIES)).default([]),
  isRightsVerified: z.boolean().default(false),
  isApproved: z.boolean().default(false),
  isFree: z.boolean().default(false),
  rightsNotes: z.string().max(800).optional().default(''),
});

export const updateFreeMovieSchema = z.object({
  tmdbId: z.number().int().positive().optional(),
  industry: z.enum(['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'World']).optional(),
  language: z.string().trim().min(2).max(12).optional(),
  categories: z.array(z.enum(FREE_MOVIE_CATEGORIES)).optional(),
  isRightsVerified: z.boolean().optional(),
  isApproved: z.boolean().optional(),
  isFree: z.boolean().optional(),
  availabilityStatus: z
    .enum(['available', 'region_blocked', 'private', 'deleted', 'embed_disabled', 'pending_review', 'rejected'])
    .optional(),
  rightsNotes: z.string().max(800).optional(),
});

export const discoverChannelSchema = z.object({
  channelId: z.string().trim().min(10),
  query: z.string().trim().max(80).optional().default('full movie'),
  maxResults: z.number().min(1).max(20).optional().default(10),
});

export const adminListChannels = asyncHandler(async (req, res) => {
  const channels = await AuthorizedChannel.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, youtubeConfigured: isYoutubeConfigured(), data: channels });
});

export const adminAddChannel = asyncHandler(async (req, res) => {
  const { channelInput, industry, rightsNotes, channelName } = req.body;
  let info;
  if (isYoutubeConfigured()) {
    info = await lookupYoutubeChannel(channelInput);
  } else {
    const cleanId = channelInput.trim();
    if (!/^UC[A-Za-z0-9_-]{22}$/.test(cleanId)) {
      throw new AppError(
        'YOUTUBE_API_KEY is not configured yet. Provide a raw UC... channel ID and channelName manually, or add YOUTUBE_API_KEY to backend/.env.',
        400,
        'YOUTUBE_NOT_CONFIGURED'
      );
    }
    info = {
      channelId: cleanId,
      channelName: channelName || cleanId,
      handle: '',
      channelUrl: `https://www.youtube.com/channel/${cleanId}`,
      thumbnailUrl: '',
      description: '',
    };
  }

  const channel = await AuthorizedChannel.findOneAndUpdate(
    { channelId: info.channelId },
    {
      $set: {
        ...info,
        industry,
        rightsNotes,
        isAuthorized: true,
        addedBy: req.user._id,
      },
    },
    { upsert: true, new: true }
  );

  res.status(201).json({ success: true, data: channel });
});

export const adminToggleChannel = asyncHandler(async (req, res) => {
  const channel = await AuthorizedChannel.findById(req.params.id);
  if (!channel) throw new AppError('Channel not found.', 404, 'NOT_FOUND');
  channel.isAuthorized = !channel.isAuthorized;
  await channel.save();
  res.json({ success: true, data: channel });
});

export const adminDeleteChannel = asyncHandler(async (req, res) => {
  await AuthorizedChannel.deleteOne({ _id: req.params.id });
  res.json({ success: true, message: 'Authorized channel removed.' });
});

export const adminInspectYoutubeUrl = asyncHandler(async (req, res) => {
  const video = await inspectYoutubeVideo(req.body.youtubeUrl, 'IN', true);
  if (!video.exists) {
    return res.json({ success: true, data: { video, tmdb: { candidates: [] } } });
  }
  const tmdb = await suggestTmdbMatches(video.youtubeTitle).catch(() => ({ cleanedTitle: '', extractedYear: null, candidates: [] }));
  const authorizedChannel = await AuthorizedChannel.findOne({ channelId: video.channelId, isAuthorized: true }).lean();

  res.json({
    success: true,
    data: {
      video,
      isAuthorizedChannel: Boolean(authorizedChannel),
      authorizedChannel: authorizedChannel || null,
      tmdb,
    },
  });
});

export const adminDiscoverChannelMovies = asyncHandler(async (req, res) => {
  const { channelId, query, maxResults } = req.body;
  const channel = await AuthorizedChannel.findOne({ channelId, isAuthorized: true });
  if (!channel) {
    throw new AppError(
      'Only admin-approved authorized YouTube channels can be scanned for free movies.',
      403,
      'CHANNEL_NOT_AUTHORIZED'
    );
  }

  const candidates = await discoverFromAuthorizedChannel({ channelId, query, maxResults, country: 'IN' });
  const existingIds = new Set(
    (await FreeMovie.find({ youtubeVideoId: { $in: candidates.map((c) => c.youtubeVideoId) } }).select('youtubeVideoId').lean()).map(
      (x) => x.youtubeVideoId
    )
  );

  // Return candidates with TMDB match suggestions for admin review (NEVER auto-approving!)
  const enriched = await Promise.all(
    candidates.map(async (c) => {
      const tmdb = await suggestTmdbMatches(c.youtubeTitle).catch(() => ({ candidates: [] }));
      return {
        ...c,
        alreadyAdded: existingIds.has(c.youtubeVideoId),
        tmdbSuggestions: tmdb.candidates.slice(0, 3),
      };
    })
  );

  channel.lastSyncedAt = new Date();
  await channel.save();

  res.json({ success: true, data: enriched });
});

export const adminListFreeMovies = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status === 'approved') {
    filter.isApproved = true;
    filter.isRightsVerified = true;
    filter.isFree = true;
  } else if (req.query.status === 'pending') {
    filter.$or = [{ isApproved: false }, { isRightsVerified: false }];
  } else if (req.query.status === 'unavailable') {
    filter.availabilityStatus = { $in: ['deleted', 'private', 'region_blocked', 'embed_disabled', 'rejected'] };
  }

  const items = await FreeMovie.find(filter).sort({ updatedAt: -1 }).limit(200).lean();
  res.json({ success: true, youtubeConfigured: isYoutubeConfigured(), data: items });
});

export const adminCreateFreeMovie = asyncHandler(async (req, res) => {
  const body = req.body;
  const videoId = extractYoutubeVideoId(body.youtubeUrl);
  if (!videoId) throw new AppError('Invalid YouTube URL or video ID.', 400, 'INVALID_YOUTUBE_URL');

  // Always inspect real video metadata on backend when YouTube API key is configured
  const video = await inspectYoutubeVideo(videoId, 'IN', true);
  if (!video.exists) {
    throw new AppError('YouTube video does not exist, is deleted, or is inaccessible.', 404, 'VIDEO_NOT_FOUND');
  }
  if (!video.isFeatureLength) {
    throw new AppError(
      `Video is only ${video.durationMinutes} minutes long. Trailers, teasers, clips, shorts, and songs (< 45 min) cannot be added as full movies.`,
      400,
      'NOT_FULL_LENGTH'
    );
  }
  if (video.looksExcluded) {
    throw new AppError(
      'This video title indicates a trailer, teaser, song, clip, or non-movie upload and cannot be listed as a full movie.',
      400,
      'EXCLUDED_VIDEO_TYPE'
    );
  }

  // Enforce rights-verification guard: cannot mark approved/free publicly without rights verification
  const isRightsVerified = Boolean(body.isRightsVerified);
  const isApproved = isRightsVerified && Boolean(body.isApproved);
  const isFree = isRightsVerified && Boolean(body.isFree);

  const tmdb = await fetchTmdbSnapshot(body.tmdbId);
  const effectiveLang = body.language || tmdb.originalLanguage || 'hi';
  const categories = inferCategories({
    industry: body.industry,
    language: effectiveLang,
    releaseYear: tmdb.releaseYear,
    existing: body.categories,
  });

  const doc = await FreeMovie.findOneAndUpdate(
    { youtubeVideoId: video.youtubeVideoId },
    {
      $set: {
        tmdbId: tmdb.tmdbId,
        youtubeVideoId: video.youtubeVideoId,
        title: tmdb.title,
        youtubeTitle: video.youtubeTitle,
        description: video.description,
        overview: tmdb.overview,
        channelId: video.channelId,
        channelName: video.channelName,
        industry: body.industry,
        language: effectiveLang,
        originalLanguage: tmdb.originalLanguage,
        genre: tmdb.genre,
        categories,
        releaseYear: tmdb.releaseYear,
        releaseDate: tmdb.releaseDate,
        runtime: tmdb.runtime,
        youtubeDurationMinutes: video.durationMinutes,
        rating: tmdb.rating,
        posterUrl: tmdb.posterUrl,
        backdropUrl: tmdb.backdropUrl,
        thumbnailUrl: video.thumbnailUrl,
        viewCount: video.viewCount,
        embeddable: video.embeddable,
        availableInIndia: video.availableInIndia,
        regionRestriction: video.regionRestriction,
        availabilityStatus: isApproved ? video.availabilityStatus : 'pending_review',
        isRightsVerified,
        isApproved,
        isFree,
        rightsNotes: body.rightsNotes || '',
        verifiedBy: req.user._id,
        lastVerifiedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  safeLogEvent({
    eventType: 'streaming_lookup',
    service: 'youtube',
    userId: req.user._id,
    tmdbId: tmdb.tmdbId,
    movieTitle: tmdb.title,
    status: 'success',
    metadata: { action: 'admin_free_movie_saved', isApproved, isRightsVerified },
  });

  res.status(201).json({ success: true, data: doc });
});

export const adminUpdateFreeMovie = asyncHandler(async (req, res) => {
  const movie = await FreeMovie.findById(req.params.id);
  if (!movie) throw new AppError('Free movie listing not found.', 404, 'NOT_FOUND');

  const body = req.body;
  if (body.tmdbId && body.tmdbId !== movie.tmdbId) {
    const tmdb = await fetchTmdbSnapshot(body.tmdbId);
    Object.assign(movie, tmdb);
  }
  if (body.industry) movie.industry = body.industry;
  if (body.language) movie.language = body.language;
  if (body.categories) movie.categories = body.categories;
  if (body.rightsNotes !== undefined) movie.rightsNotes = body.rightsNotes;
  if (body.isRightsVerified !== undefined) movie.isRightsVerified = body.isRightsVerified;

  // Enforce rights invariant: public approval/free badge require isRightsVerified === true
  if (body.isApproved !== undefined) {
    if (body.isApproved && !movie.isRightsVerified) {
      throw new AppError('Verify distribution rights before approving this movie.', 400, 'RIGHTS_NOT_VERIFIED');
    }
    movie.isApproved = body.isApproved;
  }
  if (body.isFree !== undefined) {
    if (body.isFree && !movie.isRightsVerified) {
      throw new AppError('Verify distribution rights before marking this movie as FREE.', 400, 'RIGHTS_NOT_VERIFIED');
    }
    movie.isFree = body.isFree;
  }
  if (body.availabilityStatus) {
    movie.availabilityStatus = body.availabilityStatus;
  } else if (movie.isApproved && movie.availabilityStatus === 'pending_review') {
    movie.availabilityStatus = movie.availableInIndia
      ? (movie.embeddable ? 'available' : 'embed_disabled')
      : 'region_blocked';
  }

  movie.verifiedBy = req.user._id;
  movie.lastVerifiedAt = new Date();
  await movie.save();

  res.json({ success: true, data: movie });
});

export const adminRecheckFreeMovie = asyncHandler(async (req, res) => {
  const movie = await FreeMovie.findById(req.params.id);
  if (!movie) throw new AppError('Free movie listing not found.', 404, 'NOT_FOUND');

  const info = await inspectYoutubeVideo(movie.youtubeVideoId, 'IN', true);
  movie.availabilityStatus = info.availabilityStatus;
  movie.embeddable = info.embeddable;
  movie.availableInIndia = info.availableInIndia;
  movie.regionRestriction = info.regionRestriction;
  if (info.viewCount) movie.viewCount = info.viewCount;
  if (info.thumbnailUrl) movie.thumbnailUrl = info.thumbnailUrl;
  movie.lastVerifiedAt = new Date();
  await movie.save();

  res.json({ success: true, data: movie, inspection: info });
});

export const adminDeleteFreeMovie = asyncHandler(async (req, res) => {
  await FreeMovie.deleteOne({ _id: req.params.id });
  res.json({ success: true, message: 'Free movie listing removed.' });
});
