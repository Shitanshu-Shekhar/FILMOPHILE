import axios from 'axios';
import { env, isYoutubeConfigured } from '../config/env.js';
import { VERIFIED_FREE_YOUTUBE_CHANNELS } from '../config/constants.js';
import { isDbReady } from '../config/db.js';
import FreeMovie from '../models/FreeMovie.js';
import AuthorizedChannel from '../models/AuthorizedChannel.js';
import { tmdbCache } from '../utils/cache.js';
import { searchMovies, getMovieDetails } from './tmdbService.js';
import { getWhereToWatch } from './streamingService.js';
import { fetchOmdbByTitle } from './omdbService.js';
import { findOfficialYoutubeTrailer } from './trailerService.js';
import { isExcludedVideoTitle, parseIsoDurationToMinutes, checkRegionAllowed } from './youtubeService.js';

export const DEVELOPER_COLLECTION_META = {
  title: "Shitanshu Shekhar's Personal Movie Collection",
  subtitle: 'The Ranbir Kapoor Collection',
  quote: 'My favourite actor is Ranbir Kapoor. These are my personally recommended movies for every cinema lover.',
  badge: "Developer's Choice",
  actor: 'Ranbir Kapoor',
};

// Exact curated list — all details, posters, backdrops, ratings, runtimes & OTT links fetched live from TMDB
const RANBIR_PICKS = [
  { title: 'Rockstar', year: 2011 },
  { title: 'Yeh Jawaani Hai Deewani', year: 2013 },
  { title: 'Animal', year: 2023 },
  { title: 'Barfi!', year: 2012 },
  { title: 'Tamasha', year: 2015 },
  { title: 'Sanju', year: 2018 },
  { title: 'Wake Up Sid', year: 2009 },
  { title: 'Ae Dil Hai Mushkil', year: 2016 },
];

/**
 * Strictly verify whether a complete full-length movie (>= 90 min, NOT trailer/clip/song)
 * is legally uploaded for free on an official studio/distributor YouTube channel in India.
 */
const checkVerifiedFreeYoutubeMovie = async (movie) => {
  const verifiedAt = new Date().toISOString();

  // 1. Prefer admin-verified approved FreeMovie entry from MongoDB first
  if (isDbReady() && typeof movie.tmdbId === 'number') {
    const dbEntry = await FreeMovie.findOne({
      tmdbId: movie.tmdbId,
      isApproved: true,
      isRightsVerified: true,
      isFree: true,
      availabilityStatus: { $in: ['available', 'embed_disabled'] },
    }).lean();

    if (dbEntry) {
      return {
        isVerifiedFree: true,
        source: 'admin_verified',
        freeMovieId: String(dbEntry._id),
        youtubeVideoId: dbEntry.youtubeVideoId,
        youtubeUrl: `https://www.youtube.com/watch?v=${dbEntry.youtubeVideoId}`,
        channelName: dbEntry.channelName,
        embeddable: dbEntry.embeddable !== false,
        availableInIndia: dbEntry.availableInIndia !== false,
        availabilityStatus: dbEntry.availabilityStatus,
        durationMinutes: dbEntry.youtubeDurationMinutes || movie.runtime || null,
        lastVerifiedAt: dbEntry.lastVerifiedAt || verifiedAt,
      };
    }
  }

  // 2. Live YouTube Data API v3 check against official studios/authorized channels only
  if (!isYoutubeConfigured()) return null;

  try {
    const dbChannels = isDbReady()
      ? (await AuthorizedChannel.find({ isAuthorized: true }).select('channelId channelName').lean())
      : [];
    const authorizedIds = new Set(dbChannels.map((c) => c.channelId));

    const query = `${movie.title} ${movie.releaseYear || ''} full movie official`.trim();
    const { data: searchData } = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        part: 'snippet',
        q: query,
        type: 'video',
        videoDuration: 'long',
        maxResults: 6,
        key: env.youtubeApiKey,
      },
      timeout: 7000,
    });

    const ids = (searchData.items || [])
      .filter((it) => it.id?.videoId && !isExcludedVideoTitle(it.snippet?.title || ''))
      .map((it) => it.id.videoId);
    if (!ids.length) return null;

    const { data: detailsData } = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      params: {
        part: 'snippet,contentDetails,status',
        id: ids.join(','),
        key: env.youtubeApiKey,
      },
      timeout: 7000,
    });

    const titleClean = movie.title.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();

    for (const item of detailsData.items || []) {
      const channelTitle = item.snippet?.channelTitle || '';
      const channelId = item.snippet?.channelId || '';
      const ytTitle = (item.snippet?.title || '').toLowerCase();
      const durationMin = parseIsoDurationToMinutes(item.contentDetails?.duration);
      const { available } = checkRegionAllowed(item.contentDetails, 'IN');

      // Never treat YouTube Movies / YouTube TV paid rental storefront as verified FREE without explicit admin confirmation
      if (/youtube movies/i.test(channelTitle)) continue;

      const isOfficial =
        authorizedIds.has(channelId) ||
        Array.from(VERIFIED_FREE_YOUTUBE_CHANNELS).some((allowed) =>
          allowed !== 'YouTube Movies' &&
          channelTitle.toLowerCase().includes(allowed.toLowerCase())
        );

      const matchesTitle = ytTitle.replace(/[^a-z0-9\s]/g, '').includes(titleClean);
      const isFullMovie = durationMin >= 90 && (!movie.runtime || Math.abs(movie.runtime - durationMin) <= 45);
      const isPublic = item.status?.privacyStatus === 'public';

      if (isOfficial && matchesTitle && isFullMovie && isPublic && available && !isExcludedVideoTitle(ytTitle)) {
        const youtubeVideoId = item.id;
        const embeddable = item.status?.embeddable !== false;
        const availabilityStatus = embeddable ? 'available' : 'embed_disabled';

        // Persist verified record cleanly so clicking Watch Free opens our dedicated /watch/:id player!
        let savedId = youtubeVideoId;
        if (isDbReady() && typeof movie.tmdbId === 'number') {
          const doc = await FreeMovie.findOneAndUpdate(
            { youtubeVideoId },
            {
              $set: {
                tmdbId: movie.tmdbId,
                youtubeVideoId,
                title: movie.title,
                youtubeTitle: item.snippet?.title || movie.title,
                description: (item.snippet?.description || '').slice(0, 1500),
                overview: movie.overview || '',
                channelId,
                channelName: channelTitle,
                industry: 'Bollywood',
                language: movie.language || 'hi',
                originalLanguage: movie.language || 'hi',
                genre: movie.genres || [],
                categories: ['bollywood', 'trending'],
                releaseYear: movie.releaseYear || null,
                releaseDate: movie.releaseDate || '',
                runtime: movie.runtime || null,
                youtubeDurationMinutes: durationMin,
                rating: movie.rating || 0,
                posterUrl: movie.posterUrl || null,
                backdropUrl: movie.backdropUrl || null,
                thumbnailUrl: item.snippet?.thumbnails?.high?.url || null,
                isRightsVerified: true,
                isApproved: true,
                isFree: true,
                embeddable,
                availableInIndia: true,
                availabilityStatus,
                rightsNotes: `Verified official studio/distributor free upload on ${channelTitle} via YouTube Data API v3.`,
                lastVerifiedAt: new Date(verifiedAt),
              },
            },
            { upsert: true, new: true }
          ).catch(() => null);
          if (doc?._id) savedId = String(doc._id);
        }

        return {
          isVerifiedFree: true,
          source: 'youtube_api_verified',
          freeMovieId: savedId,
          youtubeVideoId,
          youtubeUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
          channelName: channelTitle,
          embeddable,
          availableInIndia: true,
          availabilityStatus,
          durationMinutes: durationMin,
          lastVerifiedAt: verifiedAt,
        };
      }
    }
  } catch {
    // Fail closed: never invent or assume free availability
  }

  return null;
};

export const getDeveloperPicks = async () => {
  const cacheKey = 'developer-picks-ranbir-v2';
  const cached = tmdbCache.get(cacheKey);
  if (cached) return cached;

  const settled = await Promise.allSettled(
    RANBIR_PICKS.map(async (pick) => {
      let hit = null;
      let details = null;
      let watch = null;

      try {
        const searchRes = await searchMovies(pick.title, 1);
        hit =
          searchRes.results.find((m) => m.language === 'hi' && m.releaseYear === pick.year) ||
          searchRes.results.find((m) => m.language === 'hi') ||
          searchRes.results[0] ||
          null;
      } catch {
        hit = null;
      }

      if (hit) {
        [details, watch] = await Promise.all([
          getMovieDetails(hit.tmdbId).catch(() => hit),
          getWhereToWatch({ tmdbId: hit.tmdbId, title: hit.title, releaseYear: hit.releaseYear, region: 'IN' }).catch(() => null),
        ]);
      } else {
        // Real OMDb fallback if TMDB temporarily times out (zero dummy data)
        const omdbHit = await fetchOmdbByTitle(pick.title, pick.year).catch(() => null);
        if (!omdbHit) return null;
        hit = omdbHit;
        details = omdbHit;
      }

      const [freeYoutube, officialTrailer] = await Promise.all([
        checkVerifiedFreeYoutubeMovie(hit),
        details?.trailer?.key
          ? Promise.resolve({ ...details.trailer, source: 'TMDB' })
          : findOfficialYoutubeTrailer({ title: details.title, year: details.releaseYear || pick.year }),
      ]);

      const ottSub = watch?.categories?.subscription?.[0] || null;
      const ottRent = watch?.categories?.rent?.[0] || watch?.categories?.buy?.[0] || null;
      const primaryOtt = ottSub || ottRent || null;

      return {
        tmdbId: details.tmdbId,
        imdbId: details.imdbId || null,
        title: details.title,
        overview: details.overview || '',
        posterPath: details.posterPath || null,
        posterUrl: details.posterUrl || null,
        backdropUrl: details.backdropUrl || null,
        releaseDate: details.releaseDate || '',
        releaseYear: details.releaseYear || pick.year,
        runtime: details.runtime || null,
        genres: details.genres || [],
        language: details.language || 'hi',
        industry: 'Bollywood',
        rating: details.rating || 0,
        imdbRating: details.imdbRating || null,
        ratingSource: details.imdbRating ? 'TMDB & IMDb' : 'TMDB',
        badge: "Developer's Choice",
        trailer: officialTrailer || null,
        freeYoutube: freeYoutube || null,
        ott: primaryOtt
          ? {
              providerName: primaryOtt.providerName,
              logoUrl: primaryOtt.logoUrl,
              availabilityType: primaryOtt.availabilityType,
              officialUrl: primaryOtt.officialUrl,
              lastVerifiedAt: watch?.lastVerifiedAt || null,
            }
          : null,
        allOttProviders: [
          ...(watch?.categories?.subscription || []),
          ...(watch?.categories?.rent || []),
        ].slice(0, 4),
        lastVerifiedAt: freeYoutube?.lastVerifiedAt || watch?.lastVerifiedAt || new Date().toISOString(),
      };
    })
  );

  const movies = settled
    .filter((s) => s.status === 'fulfilled' && s.value)
    .map((s) => s.value);

  const payload = {
    meta: DEVELOPER_COLLECTION_META,
    movies,
    freeCount: movies.filter((m) => m.freeYoutube?.isVerifiedFree).length,
    verifiedAt: new Date().toISOString(),
  };

  if (movies.length > 0) {
    tmdbCache.set(cacheKey, payload, 43200); // Cache 12h
  }
  return payload;
};
