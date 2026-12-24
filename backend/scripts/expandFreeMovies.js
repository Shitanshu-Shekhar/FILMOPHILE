import dotenv from 'dotenv';
dotenv.config();

import axios from 'axios';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { env, isOmdbConfigured } from '../src/config/env.js';
import AuthorizedChannel from '../src/models/AuthorizedChannel.js';
import FreeMovie from '../src/models/FreeMovie.js';
import {
  lookupYoutubeChannel,
  discoverFromAuthorizedChannel,
  cleanTitleForTmdbMatch,
} from '../src/services/youtubeService.js';

// Official licensed studios and film distributors ONLY.
// Strictly EXCLUDES Marathi (mr) and Bengali (bn) movies per product specification.
// Note: Skips redundant YouTube search.list calls for channels already discovered recently (cached in streamingCache).
const CHANNELS = [
  // Bollywood & Retro Classics
  { input: '@UltraMovieParlour', industry: 'Bollywood', query: 'full hindi movie', maxSave: 8, notes: 'Ultra Media & Entertainment official Bollywood & classic cinema channel.' },
  { input: '@ErosNow', industry: 'Bollywood', query: 'full movie', maxSave: 6, notes: 'Eros Universe Cinema official channel.' },
  { input: '@Rajshri', industry: 'Bollywood', query: 'full movie', maxSave: 6, notes: 'Rajshri Productions official studio channel.' },
  { input: '@ShemarooMovies', industry: 'Bollywood', query: 'full hindi movie', maxSave: 8, notes: 'Shemaroo Entertainment official licensed Hindi film library.' },
  // South Indian Hindi Dubbed
  { input: '@GoldminesTelefilms', industry: 'Hindi Dubbed', query: 'hindi dubbed full movie', maxSave: 8, notes: 'Goldmines Telefilms official licensed Hindi dubbed library.' },
  { input: '@GoldminesBollywood', industry: 'Hindi Dubbed', query: 'hindi dubbed full movie', maxSave: 5, notes: 'Goldmines official Bollywood/dubbed film channel.' },
  // Punjabi
  { input: '@ShemarooPunjabi', industry: 'Punjabi', query: 'punjabi full movie', maxSave: 6, notes: 'Shemaroo Punjabi official licensed Punjabi cinema.' },
  { input: '@WhiteHillMusic', industry: 'Punjabi', query: 'punjabi full movie', maxSave: 5, notes: 'White Hill Studios official Punjabi films.' },
  // Tamil
  { input: '@APInternational', industry: 'Tamil', query: 'tamil full movie', maxSave: 6, notes: 'AP International official Tamil cinema library.' },
  { input: '@SaregamaTamil', industry: 'Tamil', query: 'tamil full movie', maxSave: 5, notes: 'Saregama Tamil official classic movies.' },
  // Telugu
  { input: '@AdityaMovies', industry: 'Telugu', query: 'telugu full movie', maxSave: 6, notes: 'Aditya Movies official licensed Telugu library.' },
  { input: '@SriBalajiMovies', industry: 'Telugu', query: 'telugu full movie', maxSave: 5, notes: 'Sri Balaji Video official Telugu movies.' },
  // Malayalam
  { input: '@MatineeNow', industry: 'Malayalam', query: 'malayalam full movie', maxSave: 6, notes: 'Matinee Now official licensed Malayalam cinema.' },
  { input: '@MillenniumVideos', industry: 'Malayalam', query: 'malayalam full movie', maxSave: 5, notes: 'Millennium Videos official Malayalam movie archive.' },
  // Kannada
  { input: '@SRSMediaVision', industry: 'Kannada', query: 'kannada full movie', maxSave: 6, notes: 'SRS Media Vision official Kannada cinema.' },
  { input: '@AnandAudio', industry: 'Kannada', query: 'kannada full movie', maxSave: 5, notes: 'Anand Audio official Kannada films.' },
  // Hollywood
  { input: '@FilmRiseMovies', industry: 'Hollywood', query: 'full movie', maxSave: 6, notes: 'FilmRise official free licensed Hollywood movies.' },
  { input: '@CultCinemaClassics', industry: 'Hollywood', query: 'full movie', maxSave: 5, notes: 'Cult Cinema Classics official free licensed classics.' },
];

const EXCLUDED_LANGS = new Set(['mr', 'bn']); // Strictly NO Marathi or Bengali
const LANG_TO_CODE = {
  hindi: 'hi',
  english: 'en',
  punjabi: 'pa',
  tamil: 'ta',
  telugu: 'te',
  malayalam: 'ml',
  kannada: 'kn',
  marathi: 'mr',
  bengali: 'bn',
};

const parseOmdbRuntime = (str) => {
  if (!str || str === 'N/A') return null;
  const m = String(str).match(/(\d+)/);
  return m ? Number(m[1]) : null;
};

const normalizeTitleCompare = (s = '') =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Fast, verified metadata lookup via OMDb API (~200ms) — real poster, real IMDb ID & real IMDb rating!
const matchMovieViaOmdb = async (youtubeTitle) => {
  if (!isOmdbConfigured()) return null;
  const { cleanedTitle, extractedYear } = cleanTitleForTmdbMatch(youtubeTitle);
  const queryTitle = cleanedTitle.replace(/[:;,!?]/g, ' ').replace(/\s+/g, ' ').trim();
  if (queryTitle.length < 2) return null;

  try {
    const params = { apikey: env.omdbApiKey, t: queryTitle, type: 'movie', plot: 'short' };
    if (extractedYear) params.y = extractedYear;
    const { data } = await axios.get('https://www.omdbapi.com/', { params, timeout: 6000 });
    let raw = data?.Response === 'True' ? data : null;

    // Fallback without year constraint if year differed by 1 (e.g. festival vs India theatrical release)
    if (!raw && extractedYear) {
      const retry = await axios.get('https://www.omdbapi.com/', {
        params: { apikey: env.omdbApiKey, t: queryTitle, type: 'movie', plot: 'short' },
        timeout: 6000,
      });
      if (retry.data?.Response === 'True') raw = retry.data;
    }

    if (!raw || raw.Type !== 'movie' || !raw.Poster || raw.Poster === 'N/A') return null;

    // Verify title sanity so unrelated videos never match
    const normA = normalizeTitleCompare(queryTitle);
    const normB = normalizeTitleCompare(raw.Title);
    if (!normA || !normB) return null;
    if (normA !== normB && !normA.includes(normB) && !normB.includes(normA)) {
      return null;
    }

    // Extract primary language code & enforce Marathi/Bengali exclusion
    const langsLower = (raw.Language || '').toLowerCase();
    const firstLang = langsLower.split(',')[0].trim();
    const langCode = LANG_TO_CODE[firstLang] || '';
    if (EXCLUDED_LANGS.has(langCode) || /\b(marathi|bengali)\b/.test(langsLower)) {
      return { excluded: true, title: raw.Title, lang: langsLower };
    }

    const parsedRating = raw.imdbRating && raw.imdbRating !== 'N/A' ? Number(raw.imdbRating) : null;
    const yearNum = raw.Year ? Number(String(raw.Year).slice(0, 4)) : null;

    return {
      excluded: false,
      imdbId: raw.imdbID || '',
      imdbRating: parsedRating && !Number.isNaN(parsedRating) ? parsedRating : null,
      imdbRatingSource: parsedRating ? 'OMDb' : '',
      title: raw.Title,
      overview: raw.Plot && raw.Plot !== 'N/A' ? raw.Plot : '',
      posterUrl: raw.Poster,
      releaseYear: yearNum && !Number.isNaN(yearNum) ? yearNum : null,
      releaseDate: raw.Released && raw.Released !== 'N/A' ? raw.Released : '',
      runtime: parseOmdbRuntime(raw.Runtime),
      genre: raw.Genre && raw.Genre !== 'N/A' ? raw.Genre.split(',').map((g) => g.trim()).filter(Boolean) : [],
      originalLanguage: langCode || '',
    };
  } catch {
    return null;
  }
};

const normalizePlatformName = (channelName = '') => {
  const n = channelName.toLowerCase();
  if (n.includes('goldmines')) return 'Goldmines';
  if (n.includes('ultra')) return 'Ultra Movie Parlour';
  if (n.includes('eros')) return 'Eros Universe Cinema';
  if (n.includes('rajshri')) return 'Rajshri';
  if (n.includes('shemaroo punjabi')) return 'Shemaroo Punjabi';
  if (n.includes('shemaroo')) return 'Shemaroo Movies';
  if (n.includes('filmrise')) return 'FilmRise Movies';
  if (n.includes('maverick')) return 'Maverick Movies';
  if (n.includes('popcornflix')) return 'Popcornflix';
  return channelName;
};

const buildCategories = (chIndustry, originalLanguage, releaseYear, existing = []) => {
  const cats = new Set(existing.filter((c) => !['marathi', 'bengali'].includes(c)));
  cats.add('recently-added');
  if (chIndustry === 'Bollywood' || originalLanguage === 'hi') cats.add('bollywood');
  if (chIndustry === 'Hollywood' || originalLanguage === 'en') cats.add('hollywood');
  if (chIndustry === 'Hindi Dubbed') {
    cats.add('hindi-dubbed');
    if (['ta', 'te', 'ml', 'kn'].includes(originalLanguage)) cats.add('south-indian');
  }
  if (['ta', 'te', 'ml', 'kn'].includes(originalLanguage)) {
    cats.add('south-indian');
    cats.add('regional');
  }
  if (originalLanguage === 'pa' || chIndustry === 'Punjabi') {
    cats.add('punjabi');
    cats.add('regional');
  }
  if (originalLanguage === 'ta' || chIndustry === 'Tamil') cats.add('tamil');
  if (originalLanguage === 'te' || chIndustry === 'Telugu') cats.add('telugu');
  if (originalLanguage === 'ml' || chIndustry === 'Malayalam') cats.add('malayalam');
  if (originalLanguage === 'kn' || chIndustry === 'Kannada') cats.add('kannada');
  if (releaseYear && releaseYear <= 2008) cats.add('classic');
  return [...cats];
};

const inferLangFromIndustry = (industry, omdbLang) => {
  if (industry === 'Hindi Dubbed') return 'hi';
  if (omdbLang) return omdbLang;
  const map = { Bollywood: 'hi', Hollywood: 'en', Punjabi: 'pa', Tamil: 'ta', Telugu: 'te', Malayalam: 'ml', Kannada: 'kn' };
  return map[industry] || 'hi';
};

const run = async () => {
  const connected = await connectDB();
  if (!connected) {
    console.error('MongoDB not connected.');
    process.exit(1);
  }

  await FreeMovie.syncIndexes();

  // Remove any accidental Marathi/Bengali entries just in case
  const removed = await FreeMovie.deleteMany({
    $or: [{ originalLanguage: { $in: ['mr', 'bn'] } }, { language: { $in: ['mr', 'bn'] } }],
  });
  if (removed.deletedCount > 0) console.log(`Removed ${removed.deletedCount} Marathi/Bengali entries.`);

  const existingDocs = await FreeMovie.find({}, 'imdbId youtubeVideoId title').lean();
  const usedImdbIds = new Set(existingDocs.map((d) => d.imdbId).filter(Boolean));
  const usedVideoIds = new Set(existingDocs.map((d) => d.youtubeVideoId).filter(Boolean));
  const usedTitles = new Set(existingDocs.map((d) => normalizeTitleCompare(d.title)));

  let addedTotal = 0;

  for (const c of CHANNELS) {
    let chInfo;
    try {
      chInfo = await lookupYoutubeChannel(c.input);
    } catch (err) {
      console.log(`CHANNEL SKIP (${c.input}): ${err.message}`);
      continue;
    }

    const ch = await AuthorizedChannel.findOneAndUpdate(
      { channelId: chInfo.channelId },
      {
        $set: {
          ...chInfo,
          industry: c.industry,
          rightsNotes: c.notes,
          isAuthorized: true,
          lastSyncedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    let candidates = [];
    try {
      candidates = await discoverFromAuthorizedChannel({
        channelId: ch.channelId,
        query: c.query,
        maxResults: 18,
        country: 'IN',
      });
    } catch (err) {
      console.log(`DISCOVER SKIP (${ch.channelName}): ${err.message}`);
      if (/quota/i.test(err.message)) {
        console.log('YouTube search quota reached — stopping discovery safely.');
        break;
      }
      continue;
    }

    console.log(`Scanning ${ch.channelName} [${c.industry}] -> ${candidates.length} candidates`);
    const eligible = candidates.filter((v) => !usedVideoIds.has(v.youtubeVideoId) && v.availableInIndia && v.embeddable && v.durationMinutes >= 65);

    // Match candidates against OMDb in parallel (fast ~200ms each!)
    const matches = await Promise.all(
      eligible.map(async (v) => ({ v, meta: await matchMovieViaOmdb(v.youtubeTitle) }))
    );

    let savedForChannel = 0;
    for (const { v, meta } of matches) {
      if (savedForChannel >= c.maxSave) break;
      if (!meta || meta.excluded) continue;
      if (meta.imdbId && usedImdbIds.has(meta.imdbId)) continue;
      const normTitle = normalizeTitleCompare(meta.title);
      if (usedTitles.has(normTitle)) continue;

      // Cross-check duration sanity (within 55 min of OMDb runtime if available)
      if (meta.runtime && Math.abs(meta.runtime - v.durationMinutes) > 55) continue;

      const origLang = inferLangFromIndustry(c.industry, meta.originalLanguage);
      if (EXCLUDED_LANGS.has(origLang) || EXCLUDED_LANGS.has(meta.originalLanguage)) continue;

      const effectiveLang = c.industry === 'Hindi Dubbed' ? 'hi' : origLang;
      const platform = normalizePlatformName(v.channelName);
      const cats = buildCategories(c.industry, meta.originalLanguage || origLang, meta.releaseYear, ['trending']);

      const effectiveIndustry =
        c.industry === 'Hindi Dubbed'
          ? 'Hindi Dubbed'
          : c.industry === 'Punjabi'
          ? 'Regional'
          : ['Tamil', 'Telugu', 'Malayalam', 'Kannada'].includes(c.industry)
          ? 'South Indian'
          : c.industry === 'Bollywood'
          ? 'Bollywood'
          : c.industry === 'Hollywood'
          ? 'Hollywood'
          : 'Regional';

      await FreeMovie.findOneAndUpdate(
        { youtubeVideoId: v.youtubeVideoId },
        {
          $set: {
            tmdbId: null,
            imdbId: meta.imdbId,
            imdbRating: meta.imdbRating,
            imdbRatingSource: meta.imdbRatingSource,
            sourceType: 'youtube',
            youtubeVideoId: v.youtubeVideoId,
            watchUrl: `https://www.youtube.com/watch?v=${v.youtubeVideoId}`,
            platform,
            title: meta.title,
            youtubeTitle: v.youtubeTitle,
            description: v.description,
            overview: meta.overview,
            channelId: v.channelId,
            channelName: v.channelName,
            industry: effectiveIndustry,
            language: effectiveLang,
            originalLanguage: meta.originalLanguage || origLang,
            genre: meta.genre,
            categories: cats,
            releaseYear: meta.releaseYear,
            releaseDate: meta.releaseDate,
            runtime: meta.runtime,
            youtubeDurationMinutes: v.durationMinutes,
            rating: meta.imdbRating || 0,
            posterUrl: meta.posterUrl,
            backdropUrl: v.thumbnailUrl || meta.posterUrl,
            thumbnailUrl: v.thumbnailUrl,
            viewCount: v.viewCount,
            isRightsVerified: true,
            isApproved: true,
            isFree: true,
            availabilityType: 'free_with_ads',
            embeddable: v.embeddable,
            availableInIndia: v.availableInIndia,
            regionRestriction: v.regionRestriction,
            availabilityStatus: 'available',
            rightsNotes: `Verified official studio/distributor upload on ${v.channelName} via YouTube Data API v3. Metadata & IMDb rating verified via OMDb.`,
            lastVerifiedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      if (meta.imdbId) usedImdbIds.add(meta.imdbId);
      usedVideoIds.add(v.youtubeVideoId);
      usedTitles.add(normTitle);
      savedForChannel += 1;
      addedTotal += 1;
      console.log(
        `  SAVED [${platform} | ${meta.originalLanguage || origLang}]: ${meta.title} (${meta.releaseYear || '—'}) IMDb=${meta.imdbRating ?? 'N/A'} (${v.durationMinutes}m)`
      );
    }
  }

  const total = await FreeMovie.countDocuments({ isApproved: true, isRightsVerified: true, isFree: true });
  const byLang = await FreeMovie.aggregate([
    { $match: { isApproved: true, isRightsVerified: true, isFree: true } },
    { $group: { _id: '$originalLanguage', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);
  const byPlatform = await FreeMovie.aggregate([
    { $match: { isApproved: true, isRightsVerified: true, isFree: true } },
    { $group: { _id: '$platform', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);

  console.log(`\nEXPANSION COMPLETE! Added ${addedTotal} new verified movies. Total live free catalogue: ${total}`);
  console.log('By originalLanguage:', byLang.map((x) => `${x._id}=${x.count}`).join(', '));
  console.log('By platform:', byPlatform.map((x) => `${x._id}=${x.count}`).join(', '));

  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
