import axios from 'axios';
import { env, isTmdbConfigured, isOmdbConfigured } from '../config/env.js';
import { INDUSTRY_FILTERS, TMDB_GENRES } from '../config/constants.js';
import { tmdbCache, omdbCache } from '../utils/cache.js';
import { AppError } from '../utils/errors.js';
import { normalizeMovieCard, normalizeMovieDetails } from '../utils/movieFormatter.js';
import { safeLogEvent } from './analyticsService.js';

let tmdbClient = null;
let tmdbClientKey = '';
const inFlightTmdb = new Map();

const getTmdbClient = () => {
  if (!isTmdbConfigured()) {
    throw new AppError(
      'TMDB API is not configured. Add TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN to backend/.env to load live movie data.',
      503,
      'TMDB_NOT_CONFIGURED'
    );
  }

  const keySignature = env.tmdbReadAccessToken || env.tmdbApiKey;
  if (tmdbClient && tmdbClientKey === keySignature) return tmdbClient;

  const headers = { Accept: 'application/json' };
  const params = {};

  if (env.tmdbReadAccessToken) {
    headers.Authorization = `Bearer ${env.tmdbReadAccessToken}`;
  } else {
    params.api_key = env.tmdbApiKey;
  }

  tmdbClient = axios.create({
    baseURL: env.tmdbBaseUrl,
    timeout: 10000,
    headers,
    params,
  });
  tmdbClientKey = keySignature;
  return tmdbClient;
};

const fetchTmdb = async (endpoint, params = {}, ttlSeconds = env.popularCacheTtl) => {
  const cacheKey = `${endpoint}:${JSON.stringify(params)}`;
  const cached = tmdbCache.get(cacheKey);
  if (cached) return cached;

  // Deduplicate concurrent identical outbound TMDB requests
  if (inFlightTmdb.has(cacheKey)) {
    return inFlightTmdb.get(cacheKey);
  }

  const client = getTmdbClient();
  const startedAt = Date.now();
  const requestPromise = (async () => {
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const response = await client.get(endpoint, { params });
        tmdbCache.set(cacheKey, response.data, ttlSeconds);
        return response.data;
      } catch (err) {
        lastErr = err;
        const transient = err.code === 'ECONNRESET' || err.code === 'ETIMEDOUT' || err.response?.status >= 500;
        if (attempt < 2 && transient) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        break;
      }
    }
    const err = lastErr;
    const status = err.response?.status;
    const message = err.response?.data?.status_message || err.message || 'TMDB request failed';
    safeLogEvent({
      eventType: 'api_error',
      service: 'tmdb',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      errorMessage: `${endpoint} (${status || 'NET'}): ${message}`,
    });
    if (status === 404) {
      throw new AppError('Movie not found on TMDB', 404, 'MOVIE_NOT_FOUND');
    }
    if (status === 401) {
      throw new AppError('TMDB authentication failed. Please verify your TMDB credentials.', 502, 'TMDB_AUTH_FAILED');
    }
    throw new AppError(`TMDB error: ${message}`, 502, 'TMDB_ERROR');
  })().finally(() => {
    inFlightTmdb.delete(cacheKey);
  });

  inFlightTmdb.set(cacheKey, requestPromise);
  return requestPromise;
};

export const fetchOmdbByImdbId = async (imdbId) => {
  if (!isOmdbConfigured() || !imdbId) return null;
  const cached = omdbCache.get(imdbId);
  if (cached) return cached;

  try {
    const { data } = await axios.get('https://www.omdbapi.com/', {
      params: { apikey: env.omdbApiKey, i: imdbId },
      timeout: 5000,
    });
    if (data && data.Response === 'True') {
      omdbCache.set(imdbId, data, env.streamingCacheTtl);
      return data;
    }
    return null;
  } catch {
    return null;
  }
};

export const mapPageResponse = (data) => ({
  page: data.page || 1,
  totalPages: Math.min(data.total_pages || 1, 500),
  totalResults: data.total_results || 0,
  results: (data.results || [])
    .filter((m) => m && m.id && m.title)
    .map(normalizeMovieCard)
    .filter(Boolean),
});

export const resolveGenreIds = (genres) => {
  if (!genres) return [];
  const list = Array.isArray(genres) ? genres : String(genres).split(',');
  return list
    .map((g) => {
      const trimmed = String(g).trim();
      if (!trimmed) return null;
      if (/^\d+$/.test(trimmed)) return Number(trimmed);
      const match = Object.keys(TMDB_GENRES).find(
        (key) => key.toLowerCase() === trimmed.toLowerCase()
      );
      return match ? TMDB_GENRES[match] : null;
    })
    .filter(Boolean);
};

export const resolvePersonId = async (name) => {
  if (!name || !String(name).trim()) return null;
  const data = await fetchTmdb('/search/person', { query: name.trim(), page: 1 }, 3600);
  const first = data.results?.[0];
  return first ? { id: first.id, name: first.name } : null;
};

export const discoverMovies = async (options = {}) => {
  const {
    industry,
    genre,
    yearFrom,
    yearTo,
    minRating,
    minVotes = 20,
    maxVotes,
    language,
    actor,
    director,
    runtimeMin,
    runtimeMax,
    sortBy = 'popularity.desc',
    page = 1,
    includeKeywords,
    withoutGenres,
  } = options;

  const params = {
    page: Math.max(1, Number(page) || 1),
    sort_by: sortBy,
    include_adult: false,
    'vote_count.gte': Number(minVotes) || 0,
  };

  if (industry && INDUSTRY_FILTERS[industry]) {
    params.with_original_language = INDUSTRY_FILTERS[industry].with_original_language;
    params.with_origin_country = INDUSTRY_FILTERS[industry].with_origin_country;
  }

  // Explicit language filter overrides industry default only when provided
  if (language) {
    params.with_original_language = language;
  }

  const genreIds = resolveGenreIds(genre);
  if (genreIds.length > 0) {
    params.with_genres = genreIds.join(',');
  }

  if (withoutGenres) {
    params.without_genres = withoutGenres;
  }

  if (yearFrom) {
    params['primary_release_date.gte'] = `${yearFrom}-01-01`;
  }
  if (yearTo) {
    params['primary_release_date.lte'] = `${yearTo}-12-31`;
  }
  if (minRating !== undefined && minRating !== '' && Number(minRating) > 0) {
    params['vote_average.gte'] = Number(minRating);
  }
  if (maxVotes !== undefined && Number(maxVotes) > 0) {
    params['vote_count.lte'] = Number(maxVotes);
  }
  if (runtimeMin) {
    params['with_runtime.gte'] = Number(runtimeMin);
  }
  if (runtimeMax) {
    params['with_runtime.lte'] = Number(runtimeMax);
  }

  const peopleIds = [];
  if (actor) {
    const resolved = await resolvePersonId(actor);
    if (resolved) peopleIds.push(resolved.id);
    else return { page: 1, totalPages: 1, totalResults: 0, results: [] };
  }
  if (director) {
    const resolved = await resolvePersonId(director);
    if (resolved) params.with_crew = String(resolved.id);
    else return { page: 1, totalPages: 1, totalResults: 0, results: [] };
  }
  if (peopleIds.length > 0) {
    params.with_cast = peopleIds.join(',');
  }

  if (includeKeywords) {
    params.with_keywords = includeKeywords;
  }

  const data = await fetchTmdb('/discover/movie', params);
  return mapPageResponse(data);
};

export const searchKeywordIds = async (keywords = []) => {
  const results = await Promise.all(
    keywords.slice(0, 3).map(async (kw) => {
      try {
        const data = await fetchTmdb('/search/keyword', { query: kw, page: 1 }, env.genreCacheTtl);
        return data.results?.[0]?.id || null;
      } catch {
        return null;
      }
    })
  );
  return results.filter(Boolean);
};

export const getGenreList = async () => {
  const data = await fetchTmdb('/genre/movie/list', { language: 'en-US' }, env.genreCacheTtl);
  return data.genres || [];
};

export const getTrendingMovies = async ({ timeWindow = 'week', page = 1 } = {}) => {
  const data = await fetchTmdb(`/trending/movie/${timeWindow}`, { page }, env.trendingCacheTtl);
  return mapPageResponse(data);
};

export const getMovieDetails = async (tmdbId) => {
  const id = Number(tmdbId);
  if (!id || Number.isNaN(id)) {
    throw new AppError('Invalid TMDB movie ID', 400, 'INVALID_MOVIE_ID');
  }

  const normalizedCacheKey = `movie-details-norm:${id}`;
  const cachedNorm = tmdbCache.get(normalizedCacheKey);
  if (cachedNorm) return cachedNorm;

  const raw = await fetchTmdb(
    `/movie/${id}`,
    { append_to_response: 'credits,videos,keywords,similar,recommendations,external_ids' },
    env.movieDetailsCacheTtl
  );

  const imdbId = raw.imdb_id || raw.external_ids?.imdb_id || null;
  const omdbData = imdbId ? await fetchOmdbByImdbId(imdbId) : null;

  const normalized = normalizeMovieDetails(raw, omdbData);
  tmdbCache.set(normalizedCacheKey, normalized, env.movieDetailsCacheTtl);
  return normalized;
};

export const getRawWatchProviders = async (tmdbId, region = env.defaultRegion) => {
  const data = await fetchTmdb(`/movie/${tmdbId}/watch/providers`, {}, env.streamingCacheTtl);
  return {
    id: data.id,
    region: region.toUpperCase(),
    data: data.results?.[region.toUpperCase()] || null,
  };
};

export const searchMovies = async (query, page = 1) => {
  if (!query || !String(query).trim()) {
    return { page: 1, totalPages: 1, totalResults: 0, results: [] };
  }
  const data = await fetchTmdb(
    '/search/movie',
    {
      query: String(query).trim().toLowerCase(),
      page: Math.max(1, Number(page) || 1),
      include_adult: false,
    },
    env.trendingCacheTtl // 30 min cache
  );
  return mapPageResponse(data);
};

export const getSimilarMovies = async (tmdbId, page = 1) => {
  const data = await fetchTmdb(`/movie/${tmdbId}/recommendations`, { page });
  if (data.results?.length) return mapPageResponse(data);
  const fallback = await fetchTmdb(`/movie/${tmdbId}/similar`, { page });
  return mapPageResponse(fallback);
};

export const getHomeFeed = async () => {
  const feedKey = 'composed:home-feed';
  const cachedFeed = tmdbCache.get(feedKey);
  if (cachedFeed) return cachedFeed;
  if (inFlightTmdb.has(feedKey)) return inFlightTmdb.get(feedKey);

  const promise = (async () => {
    const currentYear = new Date().getFullYear();
    const [
      trendingWeek,
      trendingBollywood,
      trendingHollywood,
      hiddenGems,
      topThrillers,
      recentReleases,
    ] = await Promise.all([
      getTrendingMovies({ timeWindow: 'week', page: 1 }),
      discoverMovies({
        industry: 'Bollywood',
        sortBy: 'popularity.desc',
        minVotes: 20,
        yearFrom: currentYear - 4,
      }),
      discoverMovies({
        industry: 'Hollywood',
        sortBy: 'popularity.desc',
        minVotes: 150,
        yearFrom: currentYear - 3,
      }),
      discoverMovies({
        sortBy: 'vote_average.desc',
        minRating: 7.4,
        minVotes: 120,
        maxVotes: 2500,
      }),
      discoverMovies({
        genre: 'Thriller',
        sortBy: 'vote_average.desc',
        minRating: 7.3,
        minVotes: 300,
      }),
      discoverMovies({
        sortBy: 'primary_release_date.desc',
        yearFrom: currentYear - 1,
        yearTo: currentYear,
        minVotes: 40,
      }),
    ]);

    const featured =
      trendingWeek.results.find((m) => m.backdropPath && m.overview && m.overview.length > 60) ||
      trendingWeek.results[0] ||
      null;

    const feed = {
      featured,
      popularThisWeek: trendingWeek.results.slice(0, 16),
      trendingBollywood: trendingBollywood.results.slice(0, 16),
      trendingHollywood: trendingHollywood.results.slice(0, 16),
      hiddenGems: hiddenGems.results.slice(0, 16),
      topThrillers: topThrillers.results.slice(0, 16),
      recentlyReleased: recentReleases.results.slice(0, 16),
    };
    tmdbCache.set(feedKey, feed, env.trendingCacheTtl); // 30 min
    return feed;
  })().finally(() => inFlightTmdb.delete(feedKey));

  inFlightTmdb.set(feedKey, promise);
  return promise;
};

export const getBollywoodSections = async () => {
  const feedKey = 'composed:bollywood-sections';
  const cachedFeed = tmdbCache.get(feedKey);
  if (cachedFeed) return cachedFeed;
  if (inFlightTmdb.has(feedKey)) return inFlightTmdb.get(feedKey);

  const promise = (async () => {
    const currentYear = new Date().getFullYear();
    const [
      trending,
      latest,
      classics,
      romance,
      action,
      crimeThrillers,
      psychologicalThrillers,
      horror,
      comedy,
      family,
      underrated,
      highestRated,
    ] = await Promise.all([
      discoverMovies({ industry: 'Bollywood', sortBy: 'popularity.desc', minVotes: 15 }),
      discoverMovies({ industry: 'Bollywood', sortBy: 'primary_release_date.desc', yearFrom: currentYear - 2, yearTo: currentYear, minVotes: 5 }),
      discoverMovies({ industry: 'Bollywood', sortBy: 'vote_average.desc', yearTo: 2005, minVotes: 80 }),
      discoverMovies({ industry: 'Bollywood', genre: 'Romance', sortBy: 'popularity.desc', minVotes: 30 }),
      discoverMovies({ industry: 'Bollywood', genre: 'Action', sortBy: 'popularity.desc', minVotes: 30 }),
      discoverMovies({ industry: 'Bollywood', genre: 'Crime,Thriller', sortBy: 'vote_average.desc', minVotes: 40 }),
      discoverMovies({ industry: 'Bollywood', genre: 'Thriller,Mystery', sortBy: 'vote_average.desc', minVotes: 25 }),
      discoverMovies({ industry: 'Bollywood', genre: 'Horror', sortBy: 'popularity.desc', minVotes: 15 }),
      discoverMovies({ industry: 'Bollywood', genre: 'Comedy', sortBy: 'popularity.desc', minVotes: 30 }),
      discoverMovies({ industry: 'Bollywood', genre: 'Family', sortBy: 'vote_average.desc', minVotes: 25 }),
      discoverMovies({ industry: 'Bollywood', sortBy: 'vote_average.desc', minRating: 7.2, minVotes: 25, maxVotes: 450 }),
      discoverMovies({ industry: 'Bollywood', sortBy: 'vote_average.desc', minVotes: 120 }),
    ]);

    const sections = {
      trending: trending.results.slice(0, 14),
      latest: latest.results.slice(0, 14),
      classics: classics.results.slice(0, 14),
      romance: romance.results.slice(0, 14),
      action: action.results.slice(0, 14),
      crimeThrillers: crimeThrillers.results.slice(0, 14),
      psychologicalThrillers: psychologicalThrillers.results.slice(0, 14),
      horror: horror.results.slice(0, 14),
      comedy: comedy.results.slice(0, 14),
      family: family.results.slice(0, 14),
      underrated: underrated.results.slice(0, 14),
      highestRated: highestRated.results.slice(0, 14),
    };
    tmdbCache.set(feedKey, sections, env.popularCacheTtl); // 1 hour
    return sections;
  })().finally(() => inFlightTmdb.delete(feedKey));

  inFlightTmdb.set(feedKey, promise);
  return promise;
};

export const getHollywoodSections = async () => {
  const feedKey = 'composed:hollywood-sections';
  const cachedFeed = tmdbCache.get(feedKey);
  if (cachedFeed) return cachedFeed;
  if (inFlightTmdb.has(feedKey)) return inFlightTmdb.get(feedKey);

  const promise = (async () => {
    const currentYear = new Date().getFullYear();
    const [
      trending,
      latest,
      action,
      sciFi,
      psychologicalThrillers,
      mystery,
      horror,
      romance,
      comedy,
      animation,
      adventure,
      fantasy,
      crime,
      underrated,
    ] = await Promise.all([
      discoverMovies({ industry: 'Hollywood', sortBy: 'popularity.desc', minVotes: 200 }),
      discoverMovies({ industry: 'Hollywood', sortBy: 'primary_release_date.desc', yearFrom: currentYear - 1, yearTo: currentYear, minVotes: 50 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Action', sortBy: 'popularity.desc', minVotes: 500 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Sci-Fi', sortBy: 'vote_average.desc', minVotes: 1000 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Thriller,Mystery', sortBy: 'vote_average.desc', minVotes: 800 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Mystery', sortBy: 'vote_average.desc', minVotes: 600 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Horror', sortBy: 'popularity.desc', minVotes: 300 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Romance', sortBy: 'vote_average.desc', minVotes: 500 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Comedy', sortBy: 'popularity.desc', minVotes: 400 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Animation', sortBy: 'vote_average.desc', minVotes: 500 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Adventure', sortBy: 'popularity.desc', minVotes: 500 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Fantasy', sortBy: 'popularity.desc', minVotes: 400 }),
      discoverMovies({ industry: 'Hollywood', genre: 'Crime', sortBy: 'vote_average.desc', minVotes: 800 }),
      discoverMovies({ industry: 'Hollywood', sortBy: 'vote_average.desc', minRating: 7.4, minVotes: 200, maxVotes: 2500 }),
    ]);

    const sections = {
      trending: trending.results.slice(0, 14),
      latest: latest.results.slice(0, 14),
      action: action.results.slice(0, 14),
      sciFi: sciFi.results.slice(0, 14),
      psychologicalThrillers: psychologicalThrillers.results.slice(0, 14),
      mystery: mystery.results.slice(0, 14),
      horror: horror.results.slice(0, 14),
      romance: romance.results.slice(0, 14),
      comedy: comedy.results.slice(0, 14),
      animation: animation.results.slice(0, 14),
      adventure: adventure.results.slice(0, 14),
      fantasy: fantasy.results.slice(0, 14),
      crime: crime.results.slice(0, 14),
      underrated: underrated.results.slice(0, 14),
    };
    tmdbCache.set(feedKey, sections, env.popularCacheTtl); // 1 hour
    return sections;
  })().finally(() => inFlightTmdb.delete(feedKey));

  inFlightTmdb.set(feedKey, promise);
  return promise;
};
