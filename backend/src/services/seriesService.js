import axios from 'axios';
import { env, isTmdbConfigured } from '../config/env.js';
import { VERIFIED_PROVIDER_LINKS } from '../config/constants.js';
import { tmdbCache } from '../utils/cache.js';
import { AppError } from '../utils/errors.js';
import { buildImageUrl } from '../utils/movieFormatter.js';
import { safeLogEvent } from './analyticsService.js';

// Canonical TMDB TV genre IDs
export const TV_GENRE_ID_TO_NAME = {
  10759: 'Action & Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  10762: 'Kids',
  9648: 'Mystery',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
  37: 'Western',
};

// Popular Indian web series looked up live from TMDB (zero hardcoded metadata, ratings, seasons, or OTT platforms)
export const FEATURED_INDIAN_SERIES_QUERIES = [
  { query: 'Panchayat', year: 2020 },
  { query: 'Mirzapur', year: 2018 },
  { query: 'The Family Man', year: 2019 },
  { query: 'Farzi', year: 2023 },
  { query: 'Paatal Lok', year: 2020 },
  { query: 'Scam 1992', year: 2020 },
  { query: 'Aspirants', year: 2021 },
  { query: 'Kota Factory', year: 2019 },
  { query: 'Sacred Games', year: 2018 },
  { query: 'Special OPS', year: 2020 },
  { query: 'Delhi Crime', year: 2019 },
  { query: 'Asur', year: 2020, tvId: 100911 },
];

let tvClient = null;
let tvClientKey = '';
const inFlightTv = new Map();

const getTmdbClient = () => {
  if (!isTmdbConfigured()) {
    throw new AppError(
      'TMDB API is not configured. Add TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN to backend/.env.',
      503,
      'TMDB_NOT_CONFIGURED'
    );
  }
  const keySig = env.tmdbReadAccessToken || env.tmdbApiKey;
  if (tvClient && tvClientKey === keySig) return tvClient;

  const headers = { Accept: 'application/json' };
  const params = {};
  if (env.tmdbReadAccessToken) headers.Authorization = `Bearer ${env.tmdbReadAccessToken}`;
  else params.api_key = env.tmdbApiKey;

  tvClient = axios.create({ baseURL: env.tmdbBaseUrl, timeout: 10000, headers, params });
  tvClientKey = keySig;
  return tvClient;
};

const fetchTmdbTv = async (endpoint, params = {}, ttlSeconds = env.popularCacheTtl) => {
  const effectiveTtl = endpoint.includes('/watch/providers')
    ? env.streamingCacheTtl
    : /^\/tv\/\d+$/.test(endpoint)
    ? env.movieDetailsCacheTtl
    : endpoint.includes('/trending/')
    ? env.trendingCacheTtl
    : ttlSeconds;

  const cacheKey = `tv:${endpoint}:${JSON.stringify(params)}`;
  const cached = tmdbCache.get(cacheKey);
  if (cached) return cached;
  if (inFlightTv.has(cacheKey)) return inFlightTv.get(cacheKey);

  const client = getTmdbClient();
  const promise = (async () => {
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const { data } = await client.get(endpoint, { params });
        tmdbCache.set(cacheKey, data, effectiveTtl);
        return data;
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

    const status = lastErr?.response?.status;
    const msg = lastErr?.response?.data?.status_message || lastErr?.message || 'TMDB TV request failed';
    safeLogEvent({ eventType: 'api_error', service: 'tmdb', status: 'error', errorMessage: `${endpoint}: ${msg}` });
    if (status === 404) throw new AppError('Web series not found on TMDB', 404, 'SERIES_NOT_FOUND');
    throw new AppError(`TMDB TV error: ${msg}`, 502, 'TMDB_ERROR');
  })().finally(() => inFlightTv.delete(cacheKey));

  inFlightTv.set(cacheKey, promise);
  return promise;
};

export const resolveProviderOfficialUrl = (providerName, tmdbLink) => {
  const direct = Object.entries(VERIFIED_PROVIDER_LINKS).find(
    ([name]) => name.toLowerCase() === String(providerName || '').toLowerCase()
  );
  if (direct) return direct[1];
  return tmdbLink || null;
};

/**
 * Extract verified India OTT providers from TMDB /tv/{id}/watch/providers payload.
 */
export const formatTvWatchProviders = (rawWatchProviders, country = env.defaultRegion) => {
  const code = String(country || 'IN').toUpperCase();
  const regionData = rawWatchProviders?.results?.[code] || null;
  const tmdbLink = regionData?.link || null;
  const verifiedAt = new Date().toISOString();

  const mapList = (list = [], availabilityType) =>
    list.map((p) => ({
      providerId: p.provider_id,
      providerName: p.provider_name,
      logoUrl: buildImageUrl(p.logo_path, 'w92'),
      providerType: p.provider_name?.toLowerCase().includes('youtube') ? 'youtube' : 'ott',
      availabilityType,
      officialUrl: resolveProviderOfficialUrl(p.provider_name, tmdbLink),
      verificationSource: 'TMDB Watch Providers',
      lastVerifiedAt: verifiedAt,
    }));

  const subscription = mapList(regionData?.flatrate || [], 'subscription');
  const free = [...mapList(regionData?.free || [], 'free'), ...mapList(regionData?.ads || [], 'free')];
  const rent = mapList(regionData?.rent || [], 'rent');
  const buy = mapList(regionData?.buy || [], 'buy');

  const primaryProvider = subscription[0] || free[0] || rent[0] || buy[0] || null;

  return {
    country: code,
    tmdbWatchPage: tmdbLink,
    attribution: 'OTT availability data provided by TMDB (powered by JustWatch). We never assume or fabricate streaming platforms.',
    lastVerifiedAt: verifiedAt,
    primaryProvider,
    categories: { free, subscription, rent, buy },
    hasAnyOption: free.length + subscription.length + rent.length + buy.length > 0,
  };
};

export const normalizeSeriesCard = (raw, extra = {}) => {
  if (!raw || !raw.id) return null;
  const genres = Array.isArray(raw.genres) && raw.genres.length > 0
    ? raw.genres.map((g) => (typeof g === 'string' ? g : g.name)).filter(Boolean)
    : (raw.genre_ids || []).map((id) => TV_GENRE_ID_TO_NAME[id]).filter(Boolean);

  const firstAirDate = raw.first_air_date || '';
  const releaseYear = firstAirDate ? Number(firstAirDate.slice(0, 4)) : null;

  return {
    tvId: Number(raw.id),
    title: raw.name || raw.original_name || 'Untitled',
    originalTitle: raw.original_name || raw.name || '',
    overview: raw.overview || '',
    posterPath: raw.poster_path || null,
    posterUrl: buildImageUrl(raw.poster_path, 'w500'),
    backdropPath: raw.backdrop_path || null,
    backdropUrl: buildImageUrl(raw.backdrop_path, 'w1280'),
    firstAirDate,
    releaseYear,
    genres,
    language: raw.original_language || '',
    originCountries: raw.origin_country || [],
    rating: typeof raw.vote_average === 'number' ? Number(raw.vote_average.toFixed(1)) : 0,
    ratingSource: 'TMDB',
    voteCount: raw.vote_count || 0,
    popularity: raw.popularity || 0,
    numberOfSeasons: raw.number_of_seasons || extra.numberOfSeasons || null,
    numberOfEpisodes: raw.number_of_episodes || extra.numberOfEpisodes || null,
    primaryProvider: extra.primaryProvider || null,
    providers: extra.providers || [],
  };
};

/**
 * Enrich a TV series card with actual season count & verified India OTT provider logo from TMDB.
 * Cached aggressively (24h) so repeated loads stay fast and light on TMDB quota.
 */
export const enrichSeriesCard = async (baseSeries) => {
  if (!baseSeries?.tvId) return baseSeries;
  const cacheKey = `tv-enrich:${baseSeries.tvId}:${env.defaultRegion}`;
  const cached = tmdbCache.get(cacheKey);
  if (cached) return cached;

  try {
    const raw = await fetchTmdbTv(
      `/tv/${baseSeries.tvId}`,
      { append_to_response: 'watch/providers' },
      env.streamingCacheTtl
    );
    const watch = formatTvWatchProviders(raw['watch/providers'], env.defaultRegion);
    const allSubs = [...(watch.categories.subscription || []), ...(watch.categories.free || [])];
    const enriched = normalizeSeriesCard(raw, {
      numberOfSeasons: raw.number_of_seasons || null,
      numberOfEpisodes: raw.number_of_episodes || null,
      primaryProvider: watch.primaryProvider,
      providers: allSubs.map((p) => ({
        providerName: p.providerName,
        logoUrl: p.logoUrl,
        officialUrl: p.officialUrl,
      })),
    });
    tmdbCache.set(cacheKey, enriched, env.streamingCacheTtl);
    return enriched;
  } catch {
    return baseSeries;
  }
};

const enrichList = async (rawResults = [], limit = 12) => {
  const cards = rawResults
    .filter((r) => r && r.id && r.name && r.poster_path)
    .slice(0, limit)
    .map((r) => normalizeSeriesCard(r));
  const settled = await Promise.allSettled(cards.map((c) => enrichSeriesCard(c)));
  return settled
    .filter((s) => s.status === 'fulfilled' && s.value)
    .map((s) => s.value);
};

export const getFeaturedIndianSeries = async () => {
  const cacheKey = 'tv-featured-indian-in';
  const cached = tmdbCache.get(cacheKey);
  if (cached) return cached;

  const settled = await Promise.allSettled(
    FEATURED_INDIAN_SERIES_QUERIES.map(async ({ query, year, tvId }) => {
      if (tvId) return enrichSeriesCard({ tvId });
      const searchRes = await fetchTmdbTv('/search/tv', { query, page: 1 }, env.streamingCacheTtl);
      const results = searchRes.results || [];
      const exact =
        results.find((r) => r.origin_country?.includes('IN') && r.name.toLowerCase().includes(query.toLowerCase())) ||
        results.find((r) => r.origin_country?.includes('IN')) ||
        results.find((r) => year && r.first_air_date?.startsWith(String(year))) ||
        results[0];
      if (!exact) return null;
      return enrichSeriesCard(normalizeSeriesCard(exact));
    })
  );

  const unique = [];
  const seen = new Set();
  for (const s of settled) {
    if (s.status === 'fulfilled' && s.value && !seen.has(s.value.tvId)) {
      seen.add(s.value.tvId);
      unique.push(s.value);
    }
  }

  tmdbCache.set(cacheKey, unique, env.streamingCacheTtl);
  return unique;
};

export const getOttCategories = async () => {
  const currentYear = new Date().getFullYear();
  const [
    featuredIndian,
    trendingRaw,
    crimeThrillerRaw,
    comedyDramaRaw,
    romanticRaw,
    hindiRaw,
    internationalRaw,
    recentRaw,
  ] = await Promise.all([
    getFeaturedIndianSeries(),
    fetchTmdbTv('/trending/tv/week', { page: 1 }),
    fetchTmdbTv('/discover/tv', { with_origin_country: 'IN', with_genres: '80|9648', sort_by: 'popularity.desc', 'vote_count.gte': 15 }),
    fetchTmdbTv('/discover/tv', { with_origin_country: 'IN', with_genres: '35,18', sort_by: 'vote_average.desc', 'vote_count.gte': 15 }),
    fetchTmdbTv('/discover/tv', { with_origin_country: 'IN', with_genres: '18', with_keywords: '9840|1605', sort_by: 'popularity.desc', 'vote_count.gte': 5 }),
    fetchTmdbTv('/discover/tv', { with_original_language: 'hi', with_origin_country: 'IN', sort_by: 'popularity.desc', 'vote_count.gte': 10 }),
    fetchTmdbTv('/discover/tv', { without_origin_country: 'IN', sort_by: 'popularity.desc', 'vote_count.gte': 300 }),
    fetchTmdbTv('/discover/tv', { with_origin_country: 'IN', 'first_air_date.gte': `${currentYear - 2}-01-01`, sort_by: 'first_air_date.desc', 'vote_count.gte': 5 }),
  ]);

  const [trending, crimeThriller, comedyDrama, romantic, hindi, international, recentlyAdded] =
    await Promise.all([
      enrichList(trendingRaw.results, 12),
      enrichList(crimeThrillerRaw.results, 12),
      enrichList(comedyDramaRaw.results, 12),
      enrichList(romanticRaw.results?.length ? romanticRaw.results : comedyDramaRaw.results, 12),
      enrichList(hindiRaw.results, 12),
      enrichList(internationalRaw.results, 12),
      enrichList(recentRaw.results, 12),
    ]);

  return {
    popularIndian: featuredIndian,
    trending,
    crimeThriller,
    comedyDrama,
    romantic,
    hindi,
    international,
    recentlyAdded,
  };
};

export const searchSeries = async (query, page = 1) => {
  if (!query || !String(query).trim()) return { page: 1, totalPages: 1, totalResults: 0, results: [] };
  const data = await fetchTmdbTv('/search/tv', { query: String(query).trim(), page: Number(page) || 1 });
  const results = await enrichList(data.results, 16);
  return {
    page: data.page || 1,
    totalPages: Math.min(data.total_pages || 1, 500),
    totalResults: data.total_results || results.length,
    results,
  };
};

export const getSeriesDetails = async (tvId) => {
  const id = Number(tvId);
  if (!id || Number.isNaN(id)) throw new AppError('Invalid TMDB TV series ID', 400, 'INVALID_SERIES_ID');

  const raw = await fetchTmdbTv(
    `/tv/${id}`,
    { append_to_response: 'credits,videos,similar,recommendations,watch/providers,external_ids' },
    env.tmdbCacheTtl
  );

  const watch = formatTvWatchProviders(raw['watch/providers'], env.defaultRegion);
  const base = normalizeSeriesCard(raw, {
    numberOfSeasons: raw.number_of_seasons || null,
    numberOfEpisodes: raw.number_of_episodes || null,
    primaryProvider: watch.primaryProvider,
    providers: [...(watch.categories.subscription || []), ...(watch.categories.free || [])],
  });

  const cast = (raw.credits?.cast || []).slice(0, 14).map((m) => ({
    id: m.id,
    name: m.name,
    character: m.character || '',
    profileUrl: buildImageUrl(m.profile_path, 'w185'),
  }));

  const creators = (raw.created_by || []).map((c) => ({
    id: c.id,
    name: c.name,
    profileUrl: buildImageUrl(c.profile_path, 'w185'),
  }));

  const videos = raw.videos?.results || [];
  const officialTrailer =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    null;

  const seasons = (raw.seasons || [])
    .filter((s) => s.season_number >= 1)
    .map((s) => ({
      id: s.id,
      seasonNumber: s.season_number,
      name: s.name,
      overview: s.overview || '',
      airDate: s.air_date || '',
      episodeCount: s.episode_count || 0,
      posterUrl: buildImageUrl(s.poster_path, 'w342'),
    }));

  const similarRaw = (raw.recommendations?.results?.length ? raw.recommendations.results : raw.similar?.results) || [];
  const similar = similarRaw
    .slice(0, 12)
    .filter((r) => r && r.id && r.poster_path)
    .map((r) => normalizeSeriesCard(r));

  return {
    ...base,
    tagline: raw.tagline || '',
    status: raw.status || '',
    lastAirDate: raw.last_air_date || '',
    episodeRunTime: raw.episode_run_time?.[0] || null,
    networks: (raw.networks || []).map((n) => ({
      id: n.id,
      name: n.name,
      logoUrl: buildImageUrl(n.logo_path, 'w185'),
    })),
    productionCompanies: (raw.production_companies || []).map((p) => ({
      id: p.id,
      name: p.name,
      logoUrl: buildImageUrl(p.logo_path, 'w185'),
    })),
    imdbId: raw.external_ids?.imdb_id || null,
    cast,
    creators,
    seasons,
    trailer: officialTrailer
      ? {
          key: officialTrailer.key,
          name: officialTrailer.name,
          url: `https://www.youtube.com/watch?v=${officialTrailer.key}`,
          embedUrl: `https://www.youtube.com/embed/${officialTrailer.key}`,
        }
      : null,
    whereToWatch: watch,
    similar,
  };
};

export const getSeasonDetails = async (tvId, seasonNumber) => {
  const raw = await fetchTmdbTv(`/tv/${Number(tvId)}/season/${Number(seasonNumber)}`, {}, env.streamingCacheTtl);
  return {
    seasonNumber: raw.season_number,
    name: raw.name,
    overview: raw.overview || '',
    airDate: raw.air_date || '',
    episodes: (raw.episodes || []).map((ep) => ({
      id: ep.id,
      episodeNumber: ep.episode_number,
      name: ep.name,
      overview: ep.overview || '',
      airDate: ep.air_date || '',
      runtime: ep.runtime || null,
      rating: typeof ep.vote_average === 'number' ? Number(ep.vote_average.toFixed(1)) : 0,
      stillUrl: buildImageUrl(ep.still_path, 'w300'),
    })),
  };
};
