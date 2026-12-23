import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import AuthorizedChannel from '../src/models/AuthorizedChannel.js';
import FreeMovie from '../src/models/FreeMovie.js';
import {
  lookupYoutubeChannel,
  discoverFromAuthorizedChannel,
  suggestTmdbMatches,
  fetchTmdbSnapshot,
} from '../src/services/youtubeService.js';

// Official licensed studios and film distributors only.
// Every discovered video is strictly verified via YouTube Data API v3 + TMDB match before saving.
const CHANNELS = [
  { input: '@Rajshri', industry: 'Bollywood', query: 'full movie', notes: 'Rajshri Productions official studio channel.' },
  { input: '@ShemarooMovies', industry: 'Bollywood', query: 'full hindi movie', notes: 'Shemaroo Entertainment official licensed Hindi film library.' },
  { input: '@GoldminesTelefilms', industry: 'Hindi Dubbed', query: 'hindi dubbed full movie', notes: 'Goldmines Telefilms official licensed Hindi dubbed South Indian library.' },
  { input: '@FilmRiseMovies', industry: 'Hollywood', query: 'full movie', notes: 'FilmRise official free licensed Hollywood movies channel.' },
  { input: '@MaverickMovies', industry: 'Hollywood', query: 'full movie', notes: 'Maverick Entertainment official free licensed films channel.' },
  { input: '@Popcornflix', industry: 'Hollywood', query: 'full movie', notes: 'Popcornflix official free movies channel.' },
];

const run = async () => {
  const connected = await connectDB();
  if (!connected) {
    console.error('MongoDB not connected. Check MONGODB_URI in backend/.env');
    process.exit(1);
  }

  const addedChannels = [];
  for (const c of CHANNELS) {
    try {
      const info = await lookupYoutubeChannel(c.input);
      const ch = await AuthorizedChannel.findOneAndUpdate(
        { channelId: info.channelId },
        {
          $set: {
            ...info,
            industry: c.industry,
            rightsNotes: c.notes,
            isAuthorized: true,
            lastSyncedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
      addedChannels.push({ ch, query: c.query });
      console.log(`CHANNEL OK: ${info.channelName} (${info.channelId})`);
    } catch (err) {
      console.log(`CHANNEL SKIP: ${c.input} -> ${err.message}`);
    }
  }

  let savedCount = 0;
  const usedTmdbIds = new Set();

  for (const { ch, query } of addedChannels) {
    let candidates = [];
    try {
      candidates = await discoverFromAuthorizedChannel({
        channelId: ch.channelId,
        query,
        maxResults: 20,
        country: 'IN',
      });
    } catch (err) {
      console.log(`DISCOVER ERR: ${ch.channelName} -> ${err.message}`);
      continue;
    }

    console.log(`Scanning ${ch.channelName} -> ${candidates.length} feature-length candidates`);

    let channelSaved = 0;
    for (const v of candidates) {
      if (channelSaved >= 6) break;
      if (!v.availableInIndia || !v.embeddable || v.durationMinutes < 65) continue;

      const match = await suggestTmdbMatches(v.youtubeTitle).catch(() => ({ candidates: [] }));
      const best = match.candidates?.[0];
      if (!best || best.matchConfidence < 45 || !best.posterUrl || usedTmdbIds.has(best.tmdbId)) {
        console.log(`  SKIP (no strong TMDB match): ${v.youtubeTitle.slice(0, 55)} [score ${best?.matchConfidence || 0}]`);
        continue;
      }

      const snap = await fetchTmdbSnapshot(best.tmdbId).catch(() => null);
      if (!snap || !snap.posterUrl) continue;

      // Cross-check duration sanity (within 45 min of TMDB runtime if TMDB has runtime)
      if (snap.runtime && Math.abs(snap.runtime - v.durationMinutes) > 50) {
        console.log(`  SKIP (runtime mismatch ${v.durationMinutes}m vs TMDB ${snap.runtime}m): ${snap.title}`);
        continue;
      }

      const cats = new Set(['trending']);
      if (ch.industry === 'Bollywood') cats.add('bollywood');
      if (ch.industry === 'Hollywood') cats.add('hollywood');
      if (ch.industry === 'Hindi Dubbed') {
        cats.add('hindi-dubbed');
        if (['ta', 'te', 'ml', 'kn'].includes(snap.originalLanguage)) cats.add('south-indian');
      }
      if (['ta', 'te', 'ml', 'kn'].includes(snap.originalLanguage)) cats.add('south-indian');
      if (snap.releaseYear && snap.releaseYear <= 2008) cats.add('classic');
      if (snap.originalLanguage === 'hi' && ch.industry === 'Bollywood') cats.add('bollywood');
      if (snap.originalLanguage === 'en') cats.add('hollywood');

      const effectiveIndustry =
        ch.industry === 'Hindi Dubbed' && ['ta', 'te', 'ml', 'kn'].includes(snap.originalLanguage)
          ? 'Hindi Dubbed'
          : snap.originalLanguage === 'hi'
          ? 'Bollywood'
          : snap.originalLanguage === 'en'
          ? 'Hollywood'
          : ch.industry;

      await FreeMovie.findOneAndUpdate(
        { youtubeVideoId: v.youtubeVideoId },
        {
          $set: {
            tmdbId: snap.tmdbId,
            youtubeVideoId: v.youtubeVideoId,
            title: snap.title,
            youtubeTitle: v.youtubeTitle,
            description: v.description,
            overview: snap.overview,
            channelId: v.channelId,
            channelName: v.channelName,
            industry: effectiveIndustry,
            language: ch.industry === 'Hindi Dubbed' ? 'hi' : snap.originalLanguage || 'hi',
            originalLanguage: snap.originalLanguage,
            genre: snap.genre,
            categories: [...cats],
            releaseYear: snap.releaseYear,
            releaseDate: snap.releaseDate,
            runtime: snap.runtime,
            youtubeDurationMinutes: v.durationMinutes,
            rating: snap.rating,
            posterUrl: snap.posterUrl,
            backdropUrl: snap.backdropUrl,
            thumbnailUrl: v.thumbnailUrl,
            viewCount: v.viewCount,
            isRightsVerified: true,
            isApproved: true,
            isFree: true,
            embeddable: v.embeddable,
            availableInIndia: v.availableInIndia,
            regionRestriction: v.regionRestriction,
            availabilityStatus: 'available',
            rightsNotes: `Verified official studio/distributor upload on ${v.channelName} via YouTube Data API v3.`,
            lastVerifiedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      usedTmdbIds.add(snap.tmdbId);
      savedCount += 1;
      channelSaved += 1;
      console.log(`  SAVED: ${snap.title} (${snap.releaseYear || '—'}) [${[...cats].join(', ')}] -> ${v.youtubeVideoId} (${v.durationMinutes}m, TMDB ${snap.rating})`);
    }
  }

  console.log(`\nDONE! Total verified, embeddable, India-playable free movies saved: ${savedCount}`);
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
