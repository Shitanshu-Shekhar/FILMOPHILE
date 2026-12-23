import axios from 'axios';
import { env, isYoutubeConfigured } from '../config/env.js';
import { VERIFIED_PROVIDER_LINKS, VERIFIED_FREE_YOUTUBE_CHANNELS } from '../config/constants.js';
import { isDbReady } from '../config/db.js';
import StreamingAvailability from '../models/StreamingAvailability.js';
import { getRawWatchProviders } from './tmdbService.js';
import { streamingCache } from '../utils/cache.js';
import { buildImageUrl } from '../utils/movieFormatter.js';
import { safeLogEvent } from './analyticsService.js';

const resolveOfficialProviderUrl = (providerName, tmdbLink) => {
  // Prefer verified official homepage map for clear direct destination; fallback to TMDB/JustWatch watch page
  const direct = Object.entries(VERIFIED_PROVIDER_LINKS).find(
    ([name]) => name.toLowerCase() === String(providerName).toLowerCase()
  );
  if (direct) return direct[1];
  return tmdbLink || null;
};

/**
 * Checks YouTube Data API v3 ONLY for verified official studio/distributor channels.
 * Never returns unauthorized uploads or invented links.
 */
const checkVerifiedFreeYouTube = async (movieTitle, releaseYear) => {
  if (!isYoutubeConfigured() || !movieTitle) return null;

  try {
    const query = `${movieTitle} ${releaseYear || ''} full movie official`.trim();
    const { data } = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        part: 'snippet',
        q: query,
        type: 'video',
        videoDuration: 'long', // Movies (> 20 min)
        maxResults: 8,
        key: env.youtubeApiKey,
      },
      timeout: 7000,
    });

    const items = data.items || [];
    const verified = items.find((item) => {
      const channelTitle = item.snippet?.channelTitle || '';
      const videoTitle = (item.snippet?.title || '').toLowerCase();
      const targetTitle = movieTitle.toLowerCase();
      const isOfficialChannel = Array.from(VERIFIED_FREE_YOUTUBE_CHANNELS).some(
        (allowed) => channelTitle.toLowerCase().includes(allowed.toLowerCase())
      );
      const matchesTitle = videoTitle.includes(targetTitle);
      const notTrailer = !videoTitle.includes('trailer') && !videoTitle.includes('teaser') && !videoTitle.includes('reaction');
      return isOfficialChannel && matchesTitle && notTrailer;
    });

    if (!verified) return null;

    return {
      providerName: 'YouTube',
      channelTitle: verified.snippet.channelTitle,
      videoTitle: verified.snippet.title,
      providerType: 'youtube',
      availabilityType: 'free',
      officialUrl: `https://www.youtube.com/watch?v=${verified.id.videoId}`,
      logoUrl: null,
      verificationSource: 'YouTube Data API v3',
      lastVerifiedAt: new Date().toISOString(),
    };
  } catch (err) {
    safeLogEvent({
      eventType: 'api_error',
      service: 'youtube',
      status: 'error',
      errorMessage: err.message,
    });
    return null;
  }
};

export const getWhereToWatch = async ({ tmdbId, title, releaseYear, region = env.defaultRegion }) => {
  const country = String(region || 'IN').toUpperCase();
  const cacheKey = `watch:${tmdbId}:${country}`;
  const cached = streamingCache.get(cacheKey);
  if (cached) return cached;

  const [providerRes, verifiedYouTube] = await Promise.all([
    getRawWatchProviders(tmdbId, country),
    checkVerifiedFreeYouTube(title, releaseYear),
  ]);

  const raw = providerRes.data;
  const tmdbLink = raw?.link || null;
  const verifiedAt = new Date().toISOString();

  const mapList = (list = [], availabilityType) =>
    list.map((p) => {
      const name = p.provider_name;
      const lower = name.toLowerCase();
      const providerType = lower.includes('youtube')
        ? 'youtube'
        : availabilityType === 'rent' || availabilityType === 'buy'
        ? 'store'
        : 'ott';
      return {
        providerId: p.provider_id,
        providerName: name,
        logoUrl: buildImageUrl(p.logo_path, 'w92'),
        providerType,
        availabilityType,
        officialUrl: resolveOfficialProviderUrl(name, tmdbLink),
        verificationSource: 'TMDB Watch Providers',
        lastVerifiedAt: verifiedAt,
      };
    });

  const free = [
    ...(verifiedYouTube ? [verifiedYouTube] : []),
    ...mapList(raw?.free || [], 'free'),
    ...mapList(raw?.ads || [], 'free'),
  ];
  const subscription = mapList(raw?.flatrate || [], 'subscription');
  const rent = mapList(raw?.rent || [], 'rent');
  const buy = mapList(raw?.buy || [], 'buy');

  // Deduplicate by provider name within each bucket
  const dedupe = (arr) => {
    const seen = new Set();
    return arr.filter((item) => {
      const key = item.providerName.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const result = {
    tmdbId: Number(tmdbId),
    country,
    tmdbWatchPage: tmdbLink,
    attribution: 'Streaming availability data provided by TMDB (powered by JustWatch). Free YouTube matches checked via YouTube Data API v3 on official channels only.',
    lastVerifiedAt: verifiedAt,
    youtubeCheckEnabled: isYoutubeConfigured(),
    categories: {
      free: dedupe(free),
      subscription: dedupe(subscription),
      rent: dedupe(rent),
      buy: dedupe(buy),
    },
    hasAnyOption: free.length + subscription.length + rent.length + buy.length > 0,
  };

  // Persist verified records to MongoDB for admin observability and cache audit
  if (isDbReady()) {
    const allRows = [
      ...result.categories.free,
      ...result.categories.subscription,
      ...result.categories.rent,
      ...result.categories.buy,
    ];
    for (const row of allRows) {
      StreamingAvailability.findOneAndUpdate(
        {
          tmdbId: Number(tmdbId),
          country,
          providerName: row.providerName,
          availabilityType: row.availabilityType,
        },
        {
          $set: {
            providerId: row.providerId || null,
            logoUrl: row.logoUrl || null,
            providerType: row.providerType,
            officialUrl: row.officialUrl || null,
            lastVerifiedAt: new Date(verifiedAt),
            verificationSource: row.verificationSource,
          },
        },
        { upsert: true }
      ).catch(() => {});
    }
  }

  streamingCache.set(cacheKey, result, env.streamingCacheTtl);
  safeLogEvent({
    eventType: 'streaming_lookup',
    service: 'tmdb',
    tmdbId: Number(tmdbId),
    movieTitle: title || '',
    status: 'success',
    metadata: { country, hasAnyOption: result.hasAnyOption },
  });

  return result;
};
