import { asyncHandler } from '../utils/errors.js';
import { isTmdbConfigured, isOmdbConfigured } from '../config/env.js';
import {
  discoverMovies,
  getBollywoodSections,
  getHollywoodSections,
  getHomeFeed,
  getMovieDetails,
  getSimilarMovies,
  getTrendingMovies,
  searchMovies,
} from '../services/tmdbService.js';
import {
  fetchOmdbById,
  getOmdbBollywoodSections,
  getOmdbDiscover,
  getOmdbHiddenGems,
  getOmdbHollywoodSections,
  getOmdbHomeFeed,
  getOmdbTrending,
  searchOmdbMovies,
} from '../services/omdbService.js';
import { getWhereToWatch } from '../services/streamingService.js';
import { getDeveloperPicks } from '../services/developerPicksService.js';
import { getMovieOfficialTrailer } from '../services/trailerService.js';
import { getPersonalizedShelf } from '../services/recommendationService.js';
import { upsertMovie } from '../services/movieSyncService.js';
import { safeLogEvent } from '../services/analyticsService.js';
import WatchHistory from '../models/WatchHistory.js';
import { isDbReady } from '../config/db.js';
import UserPreference from '../models/UserPreference.js';

const useOmdbFallback = () => !isTmdbConfigured() && isOmdbConfigured();

export const home = asyncHandler(async (req, res) => {
  if (useOmdbFallback()) {
    const feed = await getOmdbHomeFeed();
    return res.json({ success: true, data: { ...feed, recommendedForYou: [] } });
  }
  const feed = await getHomeFeed();
  let recommendedForYou = [];
  if (req.user) {
    try {
      recommendedForYou = await getPersonalizedShelf(req.user._id);
    } catch {
      recommendedForYou = [];
    }
  } else {
    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  }
  return res.json({
    success: true,
    data: {
      ...feed,
      recommendedForYou,
    },
  });
});

export const bollywood = asyncHandler(async (req, res) => {
  const sections = useOmdbFallback() ? await getOmdbBollywoodSections() : await getBollywoodSections();
  res.set('Cache-Control', 'public, max-age=600, stale-while-revalidate=1800');
  res.json({ success: true, data: sections });
});

export const hollywood = asyncHandler(async (req, res) => {
  const sections = useOmdbFallback() ? await getOmdbHollywoodSections() : await getHollywoodSections();
  res.set('Cache-Control', 'public, max-age=600, stale-while-revalidate=1800');
  res.json({ success: true, data: sections });
});

export const discover = asyncHandler(async (req, res) => {
  if (useOmdbFallback()) {
    const data = await getOmdbDiscover(req.query);
    return res.json({ success: true, data });
  }
  const data = await discoverMovies({
    industry: req.query.industry,
    genre: req.query.genre,
    yearFrom: req.query.yearFrom,
    yearTo: req.query.yearTo,
    minRating: req.query.minRating,
    minVotes: req.query.minVotes !== undefined ? Number(req.query.minVotes) : 20,
    maxVotes: req.query.maxVotes ? Number(req.query.maxVotes) : undefined,
    language: req.query.language,
    actor: req.query.actor,
    director: req.query.director,
    runtimeMin: req.query.runtimeMin,
    runtimeMax: req.query.runtimeMax,
    sortBy: req.query.sortBy || 'popularity.desc',
    page: req.query.page || 1,
  });
  return res.json({ success: true, data });
});

export const trending = asyncHandler(async (req, res) => {
  const window = req.query.window === 'day' ? 'day' : 'week';
  const page = Number(req.query.page) || 1;
  const industry = req.query.industry;

  if (useOmdbFallback()) {
    const data = await getOmdbTrending(industry);
    return res.json({ success: true, data });
  }

  if (industry === 'Bollywood' || industry === 'Hollywood') {
    const data = await discoverMovies({
      industry,
      sortBy: 'popularity.desc',
      minVotes: industry === 'Bollywood' ? 15 : 150,
      yearFrom: new Date().getFullYear() - 2,
      page,
    });
    return res.json({ success: true, data });
  }

  const data = await getTrendingMovies({ timeWindow: window, page });
  res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  return res.json({ success: true, data });
});

export const hiddenGems = asyncHandler(async (req, res) => {
  const industry = ['Bollywood', 'Hollywood'].includes(req.query.industry) ? req.query.industry : undefined;
  if (useOmdbFallback()) {
    const data = await getOmdbHiddenGems(industry, req.query.genre);
    return res.json({ success: true, data });
  }
  const maxVotes = industry === 'Bollywood' ? 450 : 2500;
  const minVotes = industry === 'Bollywood' ? 20 : 120;
  const data = await discoverMovies({
    industry,
    genre: req.query.genre,
    minRating: Number(req.query.minRating) || 7.3,
    minVotes,
    maxVotes,
    sortBy: 'vote_average.desc',
    page: Number(req.query.page) || 1,
  });
  return res.json({ success: true, data });
});

export const search = asyncHandler(async (req, res) => {
  const query = String(req.query.q || '').trim();
  const page = Number(req.query.page) || 1;
  const data = useOmdbFallback() ? await searchOmdbMovies(query, page) : await searchMovies(query, page);

  if (query.length >= 2) {
    safeLogEvent({
      eventType: 'search',
      service: useOmdbFallback() ? 'omdb' : 'tmdb',
      userId: req.user?._id || null,
      query,
      status: 'success',
      metadata: { results: data.totalResults },
    });

    if (req.user && isDbReady()) {
      UserPreference.findOneAndUpdate(
        { userId: req.user._id },
        { $push: { searchHistory: { $each: [{ query }], $slice: -20 } } },
        { upsert: true }
      ).catch(() => {});
    }
  }

  res.json({ success: true, data });
});

export const movieDetails = asyncHandler(async (req, res) => {
  const idParam = String(req.params.tmdbId || '');
  const isImdbId = /^tt\d+$/i.test(idParam);

  if (isImdbId || useOmdbFallback()) {
    const movie = await fetchOmdbById(idParam, true);
    if (!movie) {
      return res.status(404).json({ success: false, code: 'MOVIE_NOT_FOUND', message: 'Movie not found on OMDb.' });
    }
    movie.trailer = await getMovieOfficialTrailer({ tmdbId: idParam, title: movie.title, year: movie.releaseYear });
    return res.json({ success: true, data: movie });
  }

  const movie = await getMovieDetails(idParam);
  if (!movie.trailer) {
    movie.trailer = await getMovieOfficialTrailer({ tmdbId: idParam, title: movie.title, year: movie.releaseYear });
  }

  if (isDbReady()) {
    const synced = await upsertMovie(movie).catch(() => null);
    if (req.user && synced) {
      WatchHistory.findOneAndUpdate(
        { userId: req.user._id, tmdbId: movie.tmdbId },
        {
          $setOnInsert: { movieId: synced._id, eventType: 'viewed' },
          $set: { watchedAt: new Date() },
        },
        { upsert: true }
      ).catch(() => {});
    }
  }

  safeLogEvent({
    eventType: 'movie_view',
    service: 'tmdb',
    userId: req.user?._id || null,
    tmdbId: movie.tmdbId,
    movieTitle: movie.title,
    genres: movie.genres,
  });

  return res.json({ success: true, data: movie });
});

export const whereToWatch = asyncHandler(async (req, res) => {
  const idParam = String(req.params.tmdbId || '');
  if (/^tt\d+$/i.test(idParam) || !isTmdbConfigured()) {
    return res.json({
      success: true,
      data: {
        tmdbId: idParam,
        country: 'IN',
        tmdbWatchPage: null,
        attribution:
          'Add TMDB_API_KEY to backend/.env to enable live verified India OTT availability from TMDB Watch Providers (powered by JustWatch). We never invent streaming links.',
        lastVerifiedAt: new Date().toISOString(),
        youtubeCheckEnabled: false,
        categories: { free: [], subscription: [], rent: [], buy: [] },
        hasAnyOption: false,
      },
    });
  }

  const tmdbId = Number(idParam);
  const title = req.query.title || '';
  const releaseYear = req.query.year || '';
  const region = req.query.region || 'IN';

  const data = await getWhereToWatch({ tmdbId, title, releaseYear, region });
  res.set('Cache-Control', 'public, max-age=3600, stale-while-revalidate=7200');
  return res.json({ success: true, data });
});

export const trailer = asyncHandler(async (req, res) => {
  const data = await getMovieOfficialTrailer({
    tmdbId: req.params.tmdbId,
    title: req.query.title || '',
    year: req.query.year || '',
  });
  res.json({ success: true, data });
});

export const developerPicks = asyncHandler(async (req, res) => {
  const data = await getDeveloperPicks();
  res.json({ success: true, data });
});

export const similar = asyncHandler(async (req, res) => {
  if (useOmdbFallback() || /^tt\d+$/i.test(String(req.params.tmdbId))) {
    return res.json({ success: true, data: { page: 1, totalPages: 1, totalResults: 0, results: [] } });
  }
  const data = await getSimilarMovies(req.params.tmdbId, Number(req.query.page) || 1);
  return res.json({ success: true, data });
});
