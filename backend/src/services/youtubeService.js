import axios from 'axios';
import { env, isYoutubeConfigured } from '../config/env.js';
import { streamingCache } from '../utils/cache.js';
import { AppError } from '../utils/errors.js';
import { searchMovies, getMovieDetails } from './tmdbService.js';
import { safeLogEvent } from './analyticsService.js';
import YoutubeSearchCache from '../models/YoutubeSearchCache.js';
import { isDbReady } from '../config/db.js';

const YT_BASE = 'https://www.googleapis.com/youtube/v3';

// Minimum duration in minutes to qualify as a feature-length movie (filters trailers/teasers/songs/clips/shorts)
export const MIN_MOVIE_DURATION_MINUTES = 45;

// Keywords that immediately disqualify non-full-movie uploads
const EXCLUDED_TITLE_PATTERNS = [
  /\btrailer\b/i,
  /\bteaser\b/i,
  /\bofficial promo\b/i,
  /\bfirst look\b/i,
  /\bglimpse\b/i,
  /\bshorts?\b/i,
  /\blyrical\b/i,
  /\bmusic video\b/i,
  /\bfull song\b/i,
  /\bvideo song\b/i,
  /\baudio jukebox\b/i,
  /\bjukebox\b/i,
  /\bmovie scene\b/i,
  /\bcomedy scene\b/i,
  /\baction scene\b/i,
  /\bdeleted scene\b/i,
  /\bclip\b/i,
  /\bmaking of\b/i,
  /\bbehind the scenes\b/i,
  /\breaction\b/i,
  /\breview\b/i,
  /\bexplained\b/i,
  /\bending explained\b/i,
  /\binterview\b/i,
  /\bepisode\s*\d+/i,
];

const ensureYoutubeConfigured = () => {
  if (!isYoutubeConfigured()) {
    throw new AppError(
      'YouTube Data API v3 is not configured. Add YOUTUBE_API_KEY to backend/.env (and Vercel Environment Variables) to verify and discover authorized YouTube movies.',
      503,
      'YOUTUBE_NOT_CONFIGURED'
    );
  }
};

/**
 * Extract an 11-character YouTube video ID from standard URL formats or raw ID.
 */
export const extractYoutubeVideoId = (input) => {
  if (!input) return null;
  const trimmed = String(input).trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const match = url.pathname.match(/\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (match) return match[1];
    }
  } catch {
    return null;
  }
  return null;
};

/**
 * Parse YouTube ISO-8601 duration (e.g., PT2H14M32S) into rounded minutes.
 */
export const parseIsoDurationToMinutes = (iso) => {
  if (!iso || typeof iso !== 'string') return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  return Math.round(hours * 60 + mins + secs / 60);
};

/**
 * Check if a YouTube video title appears to be a trailer, teaser, song, clip, or non-movie upload.
 */
export const isExcludedVideoTitle = (title = '') => {
  return EXCLUDED_TITLE_PATTERNS.some((rx) => rx.test(String(title)));
};

/**
 * Determine whether a video is playable in the target country (default: IN).
 */
export const checkRegionAllowed = (contentDetails = {}, country = 'IN') => {
  const restriction = contentDetails.regionRestriction || {};
  const allowed = Array.isArray(restriction.allowed) ? restriction.allowed.map((c) => c.toUpperCase()) : [];
  const blocked = Array.isArray(restriction.blocked) ? restriction.blocked.map((c) => c.toUpperCase()) : [];
  const target = String(country || 'IN').toUpperCase();

  let available = true;
  if (allowed.length > 0 && !allowed.includes(target)) available = false;
  if (blocked.includes(target)) available = false;

  return {
    available,
    regionRestriction: { allowed, blocked },
  };
};

/**
 * Clean YouTube movie upload titles to improve TMDB matching accuracy.
 */
export const cleanTitleForTmdbMatch = (youtubeTitle = '') => {
  let cleaned = String(youtubeTitle || '');
  // Extract year if present
  const yearMatch = cleaned.match(/\b(19\d\d|20\d\d)\b/);
  const extractedYear = yearMatch ? Number(yearMatch[1]) : null;

  // Strip common YouTube noise tokens & trailing pipes/brackets
  cleaned = cleaned
    .split(/[|\-–—]/)[0]
    .replace(/\([^)]*(?:full|movie|hindi|english|dubbed|hd|4k|uhd|official|bollywood|hollywood|south|indian|new|\d{4})[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(full\s+movie|full\s+length|full\s+hindi\s+movie|hindi\s+full\s+movie|hindi\s+dubbed|dubbed\s+in\s+hindi|hindi\s+movie|bollywood\s+movie|hollywood\s+movie|south\s+indian\s+movie|official\s+full\s+movie|hindi|english|tamil|telugu|malayalam|kannada|bollywood|hollywood|film|superhit|blockbuster|latest|new|hd|4k|uhd|1080p|720p|free|online|with\s+subtitles|eng\s+sub|subtitles)\b/gi, ' ')
    .replace(/\b(19\d\d|20\d\d)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    cleanedTitle: cleaned || youtubeTitle.slice(0, 60).trim(),
    extractedYear,
  };
};

const ytGet = async (endpoint, params, ttlSeconds = 21600) => {
  ensureYoutubeConfigured();
  const cacheKey = `yt:${endpoint}:${JSON.stringify(params)}`;
  const cached = streamingCache.get(cacheKey);
  if (cached) return cached;

  const startedAt = Date.now();
  try {
    const { data } = await axios.get(`${YT_BASE}${endpoint}`, {
      params: { ...params, key: env.youtubeApiKey },
      timeout: 10000,
    });
    streamingCache.set(cacheKey, data, ttlSeconds);
    return data;
  } catch (err) {
    const apiErr = err.response?.data?.error;
    const message = apiErr?.message || err.message || 'YouTube API error';
    safeLogEvent({
      eventType: 'api_error',
      service: 'youtube',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      errorMessage: `${endpoint}: ${message}`,
    });
    if (err.response?.status === 429 || /quota/i.test(message)) {
      throw new AppError(
        'Live YouTube search has temporarily reached its API quota/rate limit. Showing verified Filmophile & TMDB matches instead.',
        429,
        'YOUTUBE_QUOTA_EXCEEDED'
      );
    }
    if (err.response?.status === 403) {
      throw new AppError(`YouTube API quota or permission error: ${message}`, 502, 'YOUTUBE_QUOTA_OR_KEY_ERROR');
    }
    throw new AppError(`YouTube API error: ${message}`, 502, 'YOUTUBE_API_ERROR');
  }
};

/**
 * Verify a single YouTube video via videos.list (1 quota unit — super economical!).
 * Detects deleted, private, embed-disabled, region-restricted, and short/non-movie videos.
 */
export const inspectYoutubeVideo = async (videoIdOrUrl, country = 'IN', bypassCache = false) => {
  const videoId = extractYoutubeVideoId(videoIdOrUrl);
  if (!videoId) {
    throw new AppError('Invalid YouTube video URL or ID.', 400, 'INVALID_YOUTUBE_URL');
  }

  if (bypassCache) {
    streamingCache.delete(`yt:/videos:${JSON.stringify({ part: 'snippet,contentDetails,status,statistics', id: videoId })}`);
  }

  const data = await ytGet(
    '/videos',
    { part: 'snippet,contentDetails,status,statistics', id: videoId },
    bypassCache ? 60 : 21600
  );

  const item = data.items?.[0];
  if (!item) {
    return {
      youtubeVideoId: videoId,
      exists: false,
      availabilityStatus: 'deleted',
      embeddable: false,
      availableInIndia: false,
      regionRestriction: { allowed: [], blocked: [] },
      reason: 'Video was deleted, removed, or does not exist on YouTube.',
    };
  }

  const snippet = item.snippet || {};
  const contentDetails = item.contentDetails || {};
  const status = item.status || {};
  const statistics = item.statistics || {};

  const durationMinutes = parseIsoDurationToMinutes(contentDetails.duration);
  const { available: availableInIndia, regionRestriction } = checkRegionAllowed(contentDetails, country);
  const isPrivate = status.privacyStatus === 'private';
  const isEmbeddable = status.embeddable !== false;
  const looksExcluded = isExcludedVideoTitle(snippet.title);
  const isFeatureLength = durationMinutes >= MIN_MOVIE_DURATION_MINUTES;

  let availabilityStatus = 'available';
  let reason = null;
  if (isPrivate) {
    availabilityStatus = 'private';
    reason = 'Video is marked private by the uploader.';
  } else if (!availableInIndia) {
    availabilityStatus = 'region_blocked';
    reason = `Video is region-restricted and unavailable in ${country}.`;
  } else if (!isEmbeddable) {
    availabilityStatus = 'embed_disabled';
    reason = 'Embedding is disabled by the rights holder on YouTube.';
  }

  const thumbs = snippet.thumbnails || {};
  const thumbnailUrl =
    thumbs.maxres?.url ||
    thumbs.standard?.url ||
    thumbs.high?.url ||
    thumbs.medium?.url ||
    thumbs.default?.url ||
    null;

  return {
    youtubeVideoId: videoId,
    exists: true,
    youtubeTitle: snippet.title || '',
    description: (snippet.description || '').slice(0, 2000),
    channelId: snippet.channelId || '',
    channelName: snippet.channelTitle || '',
    publishedAt: snippet.publishedAt || null,
    thumbnailUrl,
    durationIso: contentDetails.duration || '',
    durationMinutes,
    isFeatureLength,
    looksExcluded,
    privacyStatus: status.privacyStatus || 'public',
    embeddable: isEmbeddable,
    availableInIndia,
    regionRestriction,
    viewCount: Number(statistics.viewCount || 0),
    availabilityStatus,
    reason,
    defaultLanguage: snippet.defaultAudioLanguage || snippet.defaultLanguage || '',
  };
};

/**
 * Resolve a YouTube channel ID, handle (@YRF), or URL into verified channel metadata.
 */
export const lookupYoutubeChannel = async (input) => {
  ensureYoutubeConfigured();
  const raw = String(input || '').trim();
  if (!raw) throw new AppError('Channel ID, handle, or URL is required.', 400, 'INVALID_CHANNEL');

  let params = { part: 'snippet,statistics' };

  if (/^UC[A-Za-z0-9_-]{22}$/.test(raw)) {
    params.id = raw;
  } else if (raw.startsWith('@')) {
    params.forHandle = raw;
  } else {
    try {
      const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
      const path = url.pathname;
      const ucMatch = path.match(/\/channel\/(UC[A-Za-z0-9_-]{22})/);
      const handleMatch = path.match(/\/(@[^/]+)/);
      if (ucMatch) params.id = ucMatch[1];
      else if (handleMatch) params.forHandle = handleMatch[1];
      else throw new Error('unrecognized');
    } catch {
      params.forHandle = raw.startsWith('@') ? raw : `@${raw.replace(/\s+/g, '')}`;
    }
  }

  const data = await ytGet('/channels', params, 86400);
  const ch = data.items?.[0];
  if (!ch) {
    throw new AppError('YouTube channel not found. Try providing the UC... channel ID or @handle.', 404, 'CHANNEL_NOT_FOUND');
  }

  return {
    channelId: ch.id,
    channelName: ch.snippet?.title || '',
    handle: ch.snippet?.customUrl || '',
    channelUrl: `https://www.youtube.com/channel/${ch.id}`,
    thumbnailUrl: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url || '',
    description: (ch.snippet?.description || '').slice(0, 500),
  };
};

/**
 * Discover candidate full-length videos STRICTLY from an admin-approved authorized channel.
 * Filters out trailers, teasers, shorts, songs, clips, and videos shorter than 45 minutes.
 * Never marks any discovered video as rights-verified or approved automatically.
 */
export const discoverFromAuthorizedChannel = async ({ channelId, query = 'full movie', maxResults = 12, country = 'IN' }) => {
  ensureYoutubeConfigured();

  // Step 1: Quota-cached search scoped strictly to the authorized channelId
  const searchData = await ytGet(
    '/search',
    {
      part: 'snippet',
      channelId,
      q: query,
      type: 'video',
      videoDuration: 'long', // > 20 min
      videoEmbeddable: 'true',
      safeSearch: 'moderate',
      maxResults: Math.min(25, Math.max(1, Number(maxResults) || 12)),
      order: 'viewCount',
    },
    43200 // 12h cache to protect daily YouTube API quota
  );

  const ids = (searchData.items || [])
    .filter((it) => it.id?.videoId && !isExcludedVideoTitle(it.snippet?.title || ''))
    .map((it) => it.id.videoId);

  if (ids.length === 0) return [];

  // Step 2: Single batched videos.list call (1 quota unit!) for full status, duration & region checks
  const detailData = await ytGet(
    '/videos',
    { part: 'snippet,contentDetails,status,statistics', id: ids.join(',') },
    21600
  );

  const candidates = [];
  for (const item of detailData.items || []) {
    const durationMinutes = parseIsoDurationToMinutes(item.contentDetails?.duration);
    if (durationMinutes < MIN_MOVIE_DURATION_MINUTES) continue;
    if (isExcludedVideoTitle(item.snippet?.title || '')) continue;
    if (item.status?.privacyStatus !== 'public') continue;

    const { available: availableInIndia, regionRestriction } = checkRegionAllowed(item.contentDetails, country);
    const thumbs = item.snippet?.thumbnails || {};
    candidates.push({
      youtubeVideoId: item.id,
      youtubeTitle: item.snippet?.title || '',
      description: (item.snippet?.description || '').slice(0, 1500),
      channelId: item.snippet?.channelId || channelId,
      channelName: item.snippet?.channelTitle || '',
      thumbnailUrl: thumbs.maxres?.url || thumbs.high?.url || thumbs.medium?.url || '',
      durationMinutes,
      embeddable: item.status?.embeddable !== false,
      availableInIndia,
      regionRestriction,
      viewCount: Number(item.statistics?.viewCount || 0),
      availabilityStatus: availableInIndia
        ? (item.status?.embeddable === false ? 'embed_disabled' : 'available')
        : 'region_blocked',
      publishedAt: item.snippet?.publishedAt || null,
    });
  }

  return candidates;
};

/**
 * Search TMDB candidates matching a YouTube video's title/year so admin can verify exact metadata.
 */
export const suggestTmdbMatches = async (youtubeTitle) => {
  const { cleanedTitle, extractedYear } = cleanTitleForTmdbMatch(youtubeTitle);
  const res = await searchMovies(cleanedTitle, 1);
  const ranked = (res.results || [])
    .map((m) => {
      let score = 0;
      const tLow = m.title.toLowerCase();
      const cLow = cleanedTitle.toLowerCase();
      if (tLow === cLow) score += 50;
      else if (tLow.includes(cLow) || cLow.includes(tLow)) score += 30;
      if (extractedYear && m.releaseYear === extractedYear) score += 40;
      else if (extractedYear && m.releaseYear && Math.abs(m.releaseYear - extractedYear) <= 1) score += 15;
      score += Math.min(10, Math.round((m.rating || 0)));
      return { ...m, matchConfidence: score };
    })
    .sort((a, b) => b.matchConfidence - a.matchConfidence)
    .slice(0, 6);

  return { cleanedTitle, extractedYear, candidates: ranked };
};

/**
 * Build a verified TMDB metadata snapshot to store alongside a FreeMovie listing.
 */
export const fetchTmdbSnapshot = async (tmdbId) => {
  const movie = await getMovieDetails(Number(tmdbId));
  return {
    tmdbId: movie.tmdbId,
    title: movie.title,
    overview: movie.overview || '',
    originalLanguage: movie.language || '',
    genre: movie.genres || [],
    releaseYear: movie.releaseYear || null,
    releaseDate: movie.releaseDate || '',
    runtime: movie.runtime || null,
    rating: movie.rating || 0,
    posterUrl: movie.posterUrl || null,
    backdropUrl: movie.backdropUrl || null,
  };
};

/**
 * Dynamic YouTube movie search (respecting YouTube API quotas with caching).
 * Strict separation: NEVER treats a search result as an authorized free movie.
 * Returns verified (DB-approved free) and unverified results in separate arrays.
 */
export const dynamicSearchYoutubeMovies = async ({
  query,
  pageToken = '',
  industry = '',
  language = '',
  genre = '',
  yearFrom = '',
  yearTo = '',
  duration = '',
  authorizedChannelIds = new Set(),
  verifiedFreeByVideoId = new Map(),
  country = 'IN',
}) => {
  ensureYoutubeConfigured();
  const rawQuery = String(query || '').trim().replace(/\s+/g, ' ');
  if (rawQuery.length < 2) {
    return { verified: [], unverified: [], nextPageToken: null, totalResults: 0, queryUsed: '', cached: false };
  }

  // Build intelligent full-movie search query
  const langMap = { hi: 'Hindi', en: 'English', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada' };
  const tokens = [rawQuery];
  if (industry === 'Hindi Dubbed' && !/hindi/i.test(rawQuery)) tokens.push('Hindi dubbed');
  else if (industry === 'Bollywood' && !/hindi|bollywood/i.test(rawQuery)) tokens.push('Hindi');
  else if (industry === 'South Indian' && !/south|tamil|telugu|malayalam/i.test(rawQuery)) tokens.push('South Indian');
  else if (language && langMap[language] && !new RegExp(langMap[language], 'i').test(rawQuery)) {
    tokens.push(langMap[language]);
  }
  if (!/full\s+movie/i.test(rawQuery)) tokens.push('full movie');
  const queryUsed = tokens.join(' ').trim();

  // Persistent cache key normalized to avoid duplicate YouTube quota burn across cold starts
  const normalizedKey = `yt-dyn-v2:${queryUsed.toLowerCase()}:${pageToken}:${country}`;
  let cachedPayload = streamingCache.get(normalizedKey);
  let cacheSource = cachedPayload ? 'memory' : null;

  // Check MongoDB persistent 24h cache when memory cache misses (e.g. Vercel cold start)
  if (!cachedPayload && isDbReady()) {
    try {
      const dbCache = await YoutubeSearchCache.findOne({
        cacheKey: normalizedKey,
        expiresAt: { $gt: new Date() },
      }).lean();
      if (dbCache) {
        cachedPayload = {
          items: dbCache.candidates || [],
          nextPageToken: dbCache.nextPageToken || null,
        };
        streamingCache.set(normalizedKey, cachedPayload, 7200);
        cacheSource = 'mongodb';
      }
    } catch {
      // Non-fatal: fall through to live YouTube API
    }
  }

  let rawVideoItems = cachedPayload?.items || null;
  let nextPageToken = cachedPayload?.nextPageToken || null;

  if (!rawVideoItems) {
    const searchData = await ytGet(
      '/search',
      {
        part: 'snippet',
        q: queryUsed,
        type: 'video',
        videoDuration: 'long',
        videoEmbeddable: 'true',
        regionCode: country,
        safeSearch: 'moderate',
        maxResults: 12,
        ...(pageToken ? { pageToken } : {}),
      },
      21600 // 6h in-memory cache
    );

    nextPageToken = searchData.nextPageToken || null;
    const candidateIds = (searchData.items || [])
      .filter((it) => it.id?.videoId && !isExcludedVideoTitle(it.snippet?.title || ''))
      .map((it) => it.id.videoId);

    if (candidateIds.length === 0) {
      rawVideoItems = [];
    } else {
      // Batched videos.list call (1 quota unit!) for duration, embeddable, privacy & India region check
      const detailData = await ytGet(
        '/videos',
        { part: 'snippet,contentDetails,status,statistics', id: candidateIds.join(',') },
        21600
      );
      rawVideoItems = detailData.items || [];
    }

    const toStore = { items: rawVideoItems, nextPageToken };
    streamingCache.set(normalizedKey, toStore, 21600);

    // Save persistently in MongoDB for 24h to survive serverless cold starts & protect daily quota
    if (isDbReady()) {
      YoutubeSearchCache.findOneAndUpdate(
        { cacheKey: normalizedKey },
        {
          $set: {
            queryUsed,
            nextPageToken,
            candidates: rawVideoItems,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        },
        { upsert: true }
      ).catch(() => {});
    }
  }

  if (rawVideoItems.length === 0) {
    return {
      verified: [],
      unverified: [],
      nextPageToken,
      totalResults: 0,
      queryUsed,
      cached: Boolean(cacheSource),
    };
  }

  const verified = [];
  const unverified = [];

  const rawUnverified = [];
  for (const item of rawVideoItems) {
    const title = item.snippet?.title || '';
    if (isExcludedVideoTitle(title)) continue;
    if (item.status?.privacyStatus !== 'public') continue;

    const durationMinutes = parseIsoDurationToMinutes(item.contentDetails?.duration);
    if (durationMinutes < MIN_MOVIE_DURATION_MINUTES) continue;

    const { available: availableInIndia, regionRestriction } = checkRegionAllowed(item.contentDetails, country);
    const channelId = item.snippet?.channelId || '';
    const channelName = item.snippet?.channelTitle || '';
    const thumbs = item.snippet?.thumbnails || {};
    const thumbnailUrl = thumbs.maxres?.url || thumbs.high?.url || thumbs.medium?.url || '';

    if (duration === 'short' && durationMinutes > 110) continue;
    if (duration === 'medium' && (durationMinutes < 100 || durationMinutes > 150)) continue;
    if (duration === 'long' && durationMinutes < 145) continue;

    const approvedDoc = verifiedFreeByVideoId.get(item.id);
    if (approvedDoc) {
      verified.push({
        ...approvedDoc,
        youtubeDurationMinutes: durationMinutes,
        availableInIndia,
        embeddable: item.status?.embeddable !== false,
        thumbnailUrl: approvedDoc.thumbnailUrl || thumbnailUrl,
        verifiedStatus: 'verified_free',
      });
      continue;
    }

    rawUnverified.push({ item, title, durationMinutes, availableInIndia, regionRestriction, channelId, channelName, thumbnailUrl });
  }

  // Enrich unverified hits with TMDB metadata in parallel (2.5s cap each -> snappy total latency!)
  const enrichedUnverified = await Promise.all(
    rawUnverified.map(async ({ item, title, durationMinutes, availableInIndia, regionRestriction, channelId, channelName, thumbnailUrl }) => {
      let tmdbMatch = null;
      try {
        const mRes = await Promise.race([
          suggestTmdbMatches(title),
          new Promise((_, reject) => setTimeout(() => reject(new Error('TMDB_FAST_TIMEOUT')), 2500)),
        ]);
        const best = mRes.candidates?.[0];
        if (best && best.matchConfidence >= 40) tmdbMatch = best;
      } catch {
        tmdbMatch = null;
      }

      const releaseYear = tmdbMatch?.releaseYear || cleanTitleForTmdbMatch(title).extractedYear || null;
      const genres = tmdbMatch?.genres || [];

      if (yearFrom && releaseYear && releaseYear < Number(yearFrom)) return null;
      if (yearTo && releaseYear && releaseYear > Number(yearTo)) return null;
      if (genre && genres.length > 0 && !genres.some((g) => g.toLowerCase() === genre.toLowerCase())) return null;

      const isYoutubeMoviesStore = /youtube movies/i.test(channelName);
      const isAuthorizedChannel = !isYoutubeMoviesStore && authorizedChannelIds.has(channelId);

      return {
        youtubeVideoId: item.id,
        youtubeUrl: `https://www.youtube.com/watch?v=${item.id}`,
        youtubeTitle: title,
        title: tmdbMatch?.title || title,
        description: (item.snippet?.description || '').slice(0, 260),
        channelId,
        channelName,
        isAuthorizedChannel,
        isFree: false,
        isVerifiedFree: false,
        thumbnailUrl,
        durationMinutes,
        embeddable: item.status?.embeddable !== false,
        availableInIndia,
        regionRestriction,
        viewCount: Number(item.statistics?.viewCount || 0),
        releaseYear,
        tmdbId: tmdbMatch?.tmdbId || null,
        posterUrl: tmdbMatch?.posterUrl || null,
        rating: tmdbMatch?.rating || 0,
        genres,
        language: tmdbMatch?.language || '',
        verifiedStatus: 'unverified',
      };
    })
  );

  for (const entry of enrichedUnverified) {
    if (entry) unverified.push(entry);
  }

  return {
    verified,
    unverified,
    nextPageToken,
    totalResults: verified.length + unverified.length,
    queryUsed,
    cached: Boolean(cacheSource),
  };
};
