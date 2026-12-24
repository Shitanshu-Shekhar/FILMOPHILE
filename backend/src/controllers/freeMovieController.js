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
import { streamingCache } from '../utils/cache.js';

const FREE_CARD_SELECT =
  'tmdbId imdbId imdbRating imdbRatingSource sourceType youtubeVideoId watchUrl platform title channelName industry language originalLanguage genre categories releaseYear runtime youtubeDurationMinutes rating posterUrl thumbnailUrl viewCount isRightsVerified isApproved isFree availabilityType embeddable availableInIndia availabilityStatus createdAt';
const FREE_CATS_CACHE_KEY = 'free-movies:public-shelves:v2';
const invalidateFreeShelvesCache = () => streamingCache.delete(FREE_CATS_CACHE_KEY);

// Strict public visibility gate:
// - ONLY approved, rights-verified, free / free-with-ads, India-accessible entries
// - Excludes subscription_required, unavailable, unverified, Marathi, Bengali, Punjabi, Tamil, Telugu, Malayalam, Kannada
// - Note: Hindi-dubbed movies have language === 'hi' so they remain visible under Hindi Dubbed
const EXCLUDED_PUBLIC_LANGUAGES = ['mr', 'bn', 'pa', 'ta', 'te', 'ml', 'kn'];
const PUBLIC_FILTER = {
  isApproved: true,
  isRightsVerified: true,
  isFree: true,
  availabilityStatus: { $in: ['available', 'embed_disabled'] },
  availabilityType: { $in: ['free', 'free_with_ads', null] },
  language: { $nin: EXCLUDED_PUBLIC_LANGUAGES },
};

const inferCategories = ({ industry, language, releaseYear, existing = [] }) => {
  const cats = new Set(existing.filter((c) => FREE_MOVIE_CATEGORIES.includes(c)));
  if (industry === 'Bollywood') cats.add('bollywood');
  if (industry === 'Hollywood') cats.add('hollywood');
  if (industry === 'Hindi Dubbed') cats.add('hindi-dubbed');
  if (industry === 'South Indian' || ['ta', 'te', 'ml', 'kn'].includes(language)) cats.add('south-indian');
  if (['pa', 'ta', 'te', 'ml', 'kn'].includes(language) || industry === 'Regional') cats.add('regional');
  if (language === 'pa') cats.add('punjabi');
  if (language === 'ta') cats.add('tamil');
  if (language === 'te') cats.add('telugu');
  if (language === 'ml') cats.add('malayalam');
  if (language === 'kn') cats.add('kannada');
  if (releaseYear && releaseYear <= 2008) cats.add('classic');
  return [...cats];
};

// Official verified free-tier OTT / distributor directory for India (for honest external browsing)
export const OFFICIAL_FREE_PLATFORMS_IN = [
  { name: 'Goldmines', type: 'youtube', label: 'Goldmines', description: 'Official Hindi dubbed South Indian blockbusters' },
  { name: 'Shemaroo Movies', type: 'youtube', label: 'Shemaroo Movies', description: 'Official Bollywood hits & classics' },
  { name: 'Rajshri', type: 'youtube', label: 'Rajshri', description: 'Official Bollywood family dramas & classics' },
  { name: 'Ultra Movie Parlour', type: 'youtube', label: 'Ultra Movie Parlour', description: 'Official Bollywood & retro cinema' },
  { name: 'Eros Now', type: 'youtube', label: 'Eros Universe Cinema', description: 'Official Eros cinema library' },
  { name: 'FilmRise Movies', type: 'youtube', label: 'FilmRise Movies', description: 'Ad-supported licensed Hollywood cinema' },
  { name: 'Maverick Movies', type: 'youtube', label: 'Maverick Movies', description: 'Official free Hollywood movies' },
  { name: 'Popcornflix', type: 'youtube', label: 'Popcornflix', description: 'Official free Hollywood movies' },
  { name: 'Amazon MX Player', type: 'ott', label: 'Amazon MX Player', url: 'https://www.mxplayer.in/', description: 'Free with ads movies & dubbed hits in India' },
  { name: 'ZEE5', type: 'ott', label: 'ZEE5 FREE', url: 'https://www.zee5.com/', description: 'Selected free-to-watch movies in India' },
  { name: 'Sony LIV', type: 'ott', label: 'Sony LIV', url: 'https://www.sonyliv.com/', description: 'Selected free-with-ads catalogue in India' },
  { name: 'JioHotstar', type: 'ott', label: 'JioHotstar', url: 'https://www.hotstar.com/in', description: 'Selected free movies & shows in India' },
  { name: 'ShemarooMe', type: 'ott', label: 'ShemarooMe', url: 'https://www.shemaroome.com/', description: 'Selected Bollywood classics & regional' },
  { name: 'WAVES', type: 'ott', label: 'WAVES (Prasar Bharati)', url: 'https://wavespb.com/', description: 'Free public broadcaster cinema & classics' },
];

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
    platform,
    minRating,
    availabilityType,
    yearFrom,
    yearTo,
    duration,
    search,
    sortBy = 'newest',
    page = 1,
    limit = 24,
  } = req.query;

  const query = { ...PUBLIC_FILTER };
  const andClauses = [];

  if (category && FREE_MOVIE_CATEGORIES.includes(category)) {
    if (category === 'regional') {
      andClauses.push({
        $or: [
          { categories: 'regional' },
          { industry: { $in: ['Regional', 'South Indian'] } },
          { originalLanguage: { $in: ['pa', 'ta', 'te', 'ml', 'kn'] } },
          { language: { $in: ['pa', 'ta', 'te', 'ml', 'kn'] } },
        ],
      });
    } else if (category === 'recently-added') {
      // Sorted by createdAt desc below
    } else {
      query.categories = category;
    }
  }
  if (industry && industry !== 'All') {
    if (industry === 'Regional') {
      andClauses.push({
        $or: [
          { industry: 'Regional' },
          { originalLanguage: { $in: ['pa', 'ta', 'te', 'ml', 'kn'] } },
          { language: { $in: ['pa', 'ta', 'te', 'ml', 'kn'] } },
        ],
      });
    } else {
      query.industry = industry;
    }
  }
  if (language) {
    const lang = String(language).trim().toLowerCase();
    if (EXCLUDED_PUBLIC_LANGUAGES.includes(lang)) {
      return res.json({
        success: true,
        data: { page: 1, totalPages: 1, totalResults: 0, results: [], youtubeConfigured: isYoutubeConfigured() },
      });
    }
    andClauses.push({ $or: [{ language: lang }, { originalLanguage: lang }] });
  }
  if (genre) {
    query.genre = { $regex: new RegExp(`^${String(genre).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
  }
  if (platform && platform !== 'All') {
    const safePlat = String(platform).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    andClauses.push({
      $or: [
        { platform: { $regex: new RegExp(safePlat, 'i') } },
        { channelName: { $regex: new RegExp(safePlat, 'i') } },
      ],
    });
  }
  if (availabilityType === 'free') {
    query.availabilityType = 'free';
  } else if (availabilityType === 'free_with_ads') {
    query.availabilityType = 'free_with_ads';
  }
  if (minRating && !Number.isNaN(Number(minRating))) {
    const r = Number(minRating);
    andClauses.push({ $or: [{ imdbRating: { $gte: r } }, { rating: { $gte: r } }] });
  }
  if (yearFrom || yearTo) {
    query.releaseYear = {};
    if (yearFrom) query.releaseYear.$gte = Number(yearFrom);
    if (yearTo) query.releaseYear.$lte = Number(yearTo);
  }
  if (duration === 'short') {
    andClauses.push({ $or: [{ runtime: { $lte: 110 } }, { youtubeDurationMinutes: { $lte: 110 } }] });
  } else if (duration === 'medium') {
    andClauses.push({
      $or: [
        { runtime: { $gte: 100, $lte: 150 } },
        { youtubeDurationMinutes: { $gte: 100, $lte: 150 } },
      ],
    });
  } else if (duration === 'long') {
    andClauses.push({ $or: [{ runtime: { $gte: 145 } }, { youtubeDurationMinutes: { $gte: 145 } }] });
  }
  if (search && String(search).trim()) {
    const safe = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    andClauses.push({
      $or: [
        { title: { $regex: safe, $options: 'i' } },
        { channelName: { $regex: safe, $options: 'i' } },
        { platform: { $regex: safe, $options: 'i' } },
        { genre: { $regex: safe, $options: 'i' } },
      ],
    });
  }
  if (andClauses.length > 0) {
    query.$and = andClauses;
  }

  let sort = { createdAt: -1 };
  if (sortBy === 'trending') sort = { viewCount: -1, imdbRating: -1, rating: -1 };
  else if (sortBy === 'imdb_rating') sort = { imdbRating: -1, rating: -1, viewCount: -1 };
  else if (sortBy === 'rating') sort = { rating: -1, imdbRating: -1, viewCount: -1 };
  else if (sortBy === 'year_desc') sort = { releaseYear: -1 };
  else if (sortBy === 'year_asc') sort = { releaseYear: 1 };
  else if (sortBy === 'title') sort = { title: 1 };

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(48, Math.max(1, Number(limit) || 24));
  const skip = (pageNum - 1) * pageSize;

  const [results, totalResults] = await Promise.all([
    FreeMovie.find(query).select(FREE_CARD_SELECT).sort(sort).skip(skip).limit(pageSize).lean(),
    FreeMovie.countDocuments(query),
  ]);

  res.set('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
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
        officialPlatforms: OFFICIAL_FREE_PLATFORMS_IN,
        platforms: [],
        languages: [],
        categories: {
          trending: [],
          recentlyAdded: [],
          bollywood: [],
          bollywoodClassics: [],
          hollywood: [],
          hindiDubbed: [],
          southIndian: [],
          regional: [],
          punjabi: [],
          tamil: [],
          telugu: [],
          malayalam: [],
          kannada: [],
          classic: [],
        },
      },
    });
  }

  const cachedShelves = streamingCache.get(FREE_CATS_CACHE_KEY);
  if (cachedShelves) {
    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    return res.json({ success: true, data: cachedShelves });
  }

  const [
    trending,
    recentlyAdded,
    bollywood,
    bollywoodClassics,
    hollywood,
    hindiDubbed,
    classic,
    totalApproved,
    platformAgg,
    languageAgg,
  ] = await Promise.all([
    FreeMovie.find(PUBLIC_FILTER).select(FREE_CARD_SELECT).sort({ viewCount: -1, imdbRating: -1, rating: -1 }).limit(16).lean(),
    FreeMovie.find(PUBLIC_FILTER).select(FREE_CARD_SELECT).sort({ createdAt: -1, releaseYear: -1 }).limit(16).lean(),
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'bollywood' }).select(FREE_CARD_SELECT).sort({ viewCount: -1, createdAt: -1 }).limit(16).lean(),
    FreeMovie.find({
      ...PUBLIC_FILTER,
      categories: 'bollywood',
      releaseYear: { $lte: 2008 },
    }).select(FREE_CARD_SELECT).sort({ imdbRating: -1, rating: -1, viewCount: -1 }).limit(16).lean(),
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'hollywood' }).select(FREE_CARD_SELECT).sort({ viewCount: -1, createdAt: -1 }).limit(16).lean(),
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'hindi-dubbed' }).select(FREE_CARD_SELECT).sort({ viewCount: -1, createdAt: -1 }).limit(16).lean(),
    FreeMovie.find({ ...PUBLIC_FILTER, categories: 'classic' }).select(FREE_CARD_SELECT).sort({ imdbRating: -1, rating: -1, releaseYear: 1 }).limit(16).lean(),
    FreeMovie.countDocuments(PUBLIC_FILTER),
    FreeMovie.aggregate([
      { $match: PUBLIC_FILTER },
      {
        $group: {
          _id: {
            $cond: [
              { $and: [{ $ne: ['$platform', null] }, { $ne: ['$platform', ''] }] },
              '$platform',
              '$channelName',
            ],
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, _id: 1 } },
    ]),
    FreeMovie.aggregate([
      { $match: PUBLIC_FILTER },
      { $group: { _id: { $ifNull: ['$originalLanguage', '$language'] }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  const shelvesPayload = {
    youtubeConfigured: isYoutubeConfigured(),
    totalApproved,
    officialPlatforms: OFFICIAL_FREE_PLATFORMS_IN,
    platforms: platformAgg.filter((p) => p._id).map((p) => ({ name: p._id, count: p.count })),
    languages: languageAgg.filter((l) => l._id && !EXCLUDED_PUBLIC_LANGUAGES.includes(l._id)).map((l) => ({ code: l._id, count: l.count })),
    categories: {
      trending,
      recentlyAdded,
      bollywood,
      bollywoodClassics,
      hollywood,
      hindiDubbed,
      southIndian: [],
      regional: [],
      punjabi: [],
      tamil: [],
      telugu: [],
      malayalam: [],
      kannada: [],
      classic,
    },
  };

  streamingCache.set(FREE_CATS_CACHE_KEY, shelvesPayload, 600); // 10 min backend cache
  res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.json({ success: true, data: shelvesPayload });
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

  // Enrich with fresh TMDB metadata when tmdbId is available (cached in backend)
  let tmdbDetails = null;
  if (movie.tmdbId) {
    try {
      tmdbDetails = await getMovieDetails(movie.tmdbId);
    } catch {
      tmdbDetails = null;
    }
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
      youtubeUrl: movie.youtubeVideoId
        ? `https://www.youtube.com/watch?v=${movie.youtubeVideoId}`
        : movie.watchUrl || null,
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
  industry: z.enum(['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'Regional', 'Punjabi', 'Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Classic', 'Mixed']).default('Mixed'),
  rightsNotes: z.string().max(600).optional().default(''),
  channelName: z.string().optional(),
});

export const inspectUrlSchema = z.object({
  youtubeUrl: z.string().trim().min(5, 'Paste a YouTube movie URL or video ID'),
});

export const createFreeMovieSchema = z.object({
  sourceType: z.enum(['youtube', 'ott']).default('youtube'),
  youtubeUrl: z.string().trim().optional().default(''),
  watchUrl: z.string().trim().optional().default(''),
  platform: z.string().trim().max(80).optional().default(''),
  tmdbId: z.number().int().positive('Please match a valid TMDB movie'),
  imdbId: z.string().trim().max(20).optional().default(''),
  imdbRating: z.number().min(0).max(10).nullable().optional(),
  industry: z.enum(['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'Regional', 'World']).default('Bollywood'),
  language: z.string().trim().min(2).max(12).optional(),
  categories: z.array(z.enum(FREE_MOVIE_CATEGORIES)).default([]),
  availabilityType: z.enum(['free', 'free_with_ads', 'subscription_required', 'unavailable']).default('free_with_ads'),
  isRightsVerified: z.boolean().default(false),
  isApproved: z.boolean().default(false),
  isFree: z.boolean().default(false),
  rightsNotes: z.string().max(800).optional().default(''),
});

export const updateFreeMovieSchema = z.object({
  tmdbId: z.number().int().positive().optional(),
  platform: z.string().trim().max(80).optional(),
  watchUrl: z.string().trim().optional(),
  imdbId: z.string().trim().max(20).optional(),
  imdbRating: z.number().min(0).max(10).nullable().optional(),
  industry: z.enum(['Bollywood', 'Hollywood', 'South Indian', 'Hindi Dubbed', 'Regional', 'World']).optional(),
  language: z.string().trim().min(2).max(12).optional(),
  categories: z.array(z.enum(FREE_MOVIE_CATEGORIES)).optional(),
  availabilityType: z.enum(['free', 'free_with_ads', 'subscription_required', 'unavailable']).optional(),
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
  const isOtt = body.sourceType === 'ott';

  // Enforce rights-verification guard: cannot mark approved/free publicly without rights verification
  const isRightsVerified = Boolean(body.isRightsVerified);
  const isApproved = isRightsVerified && Boolean(body.isApproved);
  const isFree = isRightsVerified && Boolean(body.isFree) && ['free', 'free_with_ads'].includes(body.availabilityType);

  const tmdb = await fetchTmdbSnapshot(body.tmdbId);
  const effectiveLang = body.language || tmdb.originalLanguage || 'hi';
  if (effectiveLang === 'mr' || effectiveLang === 'bn' || tmdb.originalLanguage === 'mr' || tmdb.originalLanguage === 'bn') {
    throw new AppError('Marathi and Bengali titles are excluded from this catalogue.', 400, 'EXCLUDED_LANGUAGE');
  }
  const categories = inferCategories({
    industry: body.industry,
    language: effectiveLang,
    releaseYear: tmdb.releaseYear,
    existing: body.categories,
  });

  if (isOtt) {
    if (!body.watchUrl || !/^https?:\/\//i.test(body.watchUrl)) {
      throw new AppError('Provide a valid official https:// watch URL for OTT entries.', 400, 'INVALID_WATCH_URL');
    }
    const platformName = body.platform || 'Official OTT';
    const doc = await FreeMovie.findOneAndUpdate(
      { tmdbId: tmdb.tmdbId, platform: platformName, sourceType: 'ott' },
      {
        $set: {
          tmdbId: tmdb.tmdbId,
          imdbId: body.imdbId || '',
          imdbRating: body.imdbRating ?? null,
          imdbRatingSource: body.imdbRating ? 'OMDb' : '',
          sourceType: 'ott',
          watchUrl: body.watchUrl.trim(),
          platform: platformName,
          channelName: platformName,
          title: tmdb.title,
          overview: tmdb.overview,
          industry: body.industry,
          language: effectiveLang,
          originalLanguage: tmdb.originalLanguage,
          genre: tmdb.genre,
          categories,
          releaseYear: tmdb.releaseYear,
          releaseDate: tmdb.releaseDate,
          runtime: tmdb.runtime,
          rating: tmdb.rating,
          posterUrl: tmdb.posterUrl,
          backdropUrl: tmdb.backdropUrl,
          embeddable: false,
          availableInIndia: true,
          availabilityType: body.availabilityType || 'free_with_ads',
          availabilityStatus: isApproved ? 'available' : 'pending_review',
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
    return res.status(201).json({ success: true, data: doc });
  }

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

  const doc = await FreeMovie.findOneAndUpdate(
    { youtubeVideoId: video.youtubeVideoId },
    {
      $set: {
        tmdbId: tmdb.tmdbId,
        imdbId: body.imdbId || '',
        imdbRating: body.imdbRating ?? null,
        imdbRatingSource: body.imdbRating ? 'OMDb' : '',
        sourceType: 'youtube',
        youtubeVideoId: video.youtubeVideoId,
        watchUrl: `https://www.youtube.com/watch?v=${video.youtubeVideoId}`,
        platform: body.platform || video.channelName,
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
        availabilityType: body.availabilityType || 'free_with_ads',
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

  invalidateFreeShelvesCache();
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
  if (body.platform !== undefined) movie.platform = body.platform;
  if (body.watchUrl !== undefined) movie.watchUrl = body.watchUrl;
  if (body.imdbId !== undefined) movie.imdbId = body.imdbId;
  if (body.imdbRating !== undefined) {
    movie.imdbRating = body.imdbRating;
    movie.imdbRatingSource = body.imdbRating ? 'OMDb' : '';
  }
  if (body.availabilityType) {
    movie.availabilityType = body.availabilityType;
    if (['subscription_required', 'unavailable'].includes(body.availabilityType)) {
      movie.isFree = false;
    }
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

  invalidateFreeShelvesCache();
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
  invalidateFreeShelvesCache();
  res.json({ success: true, message: 'Free movie listing removed.' });
});
