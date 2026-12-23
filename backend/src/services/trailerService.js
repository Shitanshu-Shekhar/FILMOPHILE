import axios from 'axios';
import { env, isYoutubeConfigured, isTmdbConfigured } from '../config/env.js';
import { tmdbCache } from '../utils/cache.js';
import { getMovieDetails } from './tmdbService.js';

/**
 * Search YouTube Data API v3 strictly for an official movie trailer (used as fallback when TMDB has no trailer or times out).
 */
export const findOfficialYoutubeTrailer = async ({ title, year }) => {
  if (!isYoutubeConfigured() || !title) return null;
  const cacheKey = `yt-trailer:${String(title).toLowerCase()}:${year || ''}`;
  const cached = tmdbCache.get(cacheKey);
  if (cached !== undefined) return cached;

  try {
    const q = `${title} ${year || ''} official trailer`.trim();
    const { data } = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        part: 'snippet',
        q,
        type: 'video',
        videoEmbeddable: 'true',
        maxResults: 5,
        key: env.youtubeApiKey,
      },
      timeout: 7000,
    });

    const items = data.items || [];
    const titleLow = String(title).toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();

    const best =
      items.find((it) => {
        const vt = (it.snippet?.title || '').toLowerCase();
        return vt.includes('official') && vt.includes('trailer') && vt.replace(/[^a-z0-9\s]/g, '').includes(titleLow);
      }) ||
      items.find((it) => {
        const vt = (it.snippet?.title || '').toLowerCase();
        return vt.includes('trailer') && vt.replace(/[^a-z0-9\s]/g, '').includes(titleLow);
      }) ||
      items.find((it) => (it.snippet?.title || '').toLowerCase().includes('trailer')) ||
      null;

    if (!best?.id?.videoId) {
      tmdbCache.set(cacheKey, null, 3600);
      return null;
    }

    const key = best.id.videoId;
    const trailer = {
      key,
      name: best.snippet?.title || `${title} — Official Trailer`,
      channelName: best.snippet?.channelTitle || '',
      url: `https://www.youtube.com/watch?v=${key}`,
      embedUrl: `https://www.youtube.com/embed/${key}`,
      source: 'YouTube Data API v3',
    };
    tmdbCache.set(cacheKey, trailer, 86400 * 3);
    return trailer;
  } catch {
    return null;
  }
};

/**
 * Resolve the official trailer for any movie: TMDB videos first, YouTube Data API v3 fallback.
 */
export const getMovieOfficialTrailer = async ({ tmdbId, title, year }) => {
  const idStr = String(tmdbId || '');
  const isNumericTmdb = /^\d+$/.test(idStr);

  if (isNumericTmdb && isTmdbConfigured()) {
    try {
      const details = await getMovieDetails(idStr);
      if (details?.trailer?.key) {
        return { ...details.trailer, source: 'TMDB' };
      }
      // TMDB responded without a trailer — try YouTube Data API v3 with verified TMDB title
      return await findOfficialYoutubeTrailer({
        title: title || details.title,
        year: year || details.releaseYear,
      });
    } catch {
      // Fall through to YouTube fallback if TMDB timed out
    }
  }

  return await findOfficialYoutubeTrailer({ title, year });
};
