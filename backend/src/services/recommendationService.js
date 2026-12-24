import crypto from 'crypto';
import { MOOD_TO_PROFILE, TMDB_GENRES } from '../config/constants.js';
import { env, isOmdbConfigured, isTmdbConfigured } from '../config/env.js';
import { isDbReady } from '../config/db.js';
import RecommendationHistory from '../models/RecommendationHistory.js';
import WatchHistory from '../models/WatchHistory.js';
import User from '../models/User.js';
import UserPreference from '../models/UserPreference.js';
import { aiCache } from '../utils/cache.js';
import { discoverMovies, getSimilarMovies, searchKeywordIds, searchMovies } from './tmdbService.js';
import { getOmdbDiscover, verifyTitlesWithOmdb } from './omdbService.js';
import {
  chatWithGemini,
  fallbackInterpretPreferences,
  interpretPreferencesWithGemini,
  rankCandidatesWithGemini,
  suggestTitlesWithGemini,
} from './geminiService.js';
import { safeLogEvent } from './analyticsService.js';

const hashKey = (prefix, payload) => {
  const hash = crypto.createHash('sha1').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
  return `${prefix}:${hash}`;
};

const loadUserContext = async (userId) => {
  if (!isDbReady() || !userId) return { profile: null, excludedTmdbIds: new Set(), likedGenres: new Set() };
  const [user, prefs, history] = await Promise.all([
    User.findById(userId).lean(),
    UserPreference.findOne({ userId }).lean(),
    WatchHistory.find({ userId }).populate('movieId', 'genres industry').lean(),
  ]);

  const excludedTmdbIds = new Set();
  const likedGenres = new Set(user?.favouriteGenres || []);

  for (const item of history) {
    if (item.feedback === 'dislike' || item.feedback === 'not_interested') {
      excludedTmdbIds.add(item.tmdbId);
    }
    if (item.feedback === 'like' && item.movieId?.genres) {
      item.movieId.genres.forEach((g) => likedGenres.add(g));
    }
  }

  return {
    profile: user
      ? {
          favouriteGenres: [...new Set([...(user.favouriteGenres || []), ...(prefs?.favouriteGenres || []), ...likedGenres])],
          preferredIndustries: user.preferredIndustries || prefs?.preferredIndustries || ['Both'],
          favouriteActors: user.favouriteActors || prefs?.preferredActors || [],
          favouriteDirectors: user.favouriteDirectors || prefs?.preferredDirectors || [],
          preferredLanguages: user.preferredLanguages || prefs?.preferredLanguages || ['en', 'hi'],
        }
      : null,
    excludedTmdbIds,
  };
};

/**
 * Deterministic scoring engine used as fallback when Gemini is unconfigured or fails,
 * and as pre-ranker before sending top candidates to Gemini.
 */
const scoreCandidate = (movie, intent, userInput = {}, userProfile = null) => {
  let score = 50;
  const targetGenres = new Set([
    ...(intent.genres || []),
    ...(userInput.genres || []),
  ]);

  // Genre overlap
  const genreMatches = (movie.genres || []).filter((g) => targetGenres.has(g)).length;
  score += genreMatches * 14;

  // Mood genre profile overlap
  for (const mood of userInput.moods || []) {
    const moodProfile = MOOD_TO_PROFILE[mood];
    if (moodProfile) {
      const mOverlap = (movie.genreIds || []).filter((id) => moodProfile.genres.includes(id)).length;
      score += mOverlap * 6;
    }
  }

  // User profile affinity
  if (userProfile?.favouriteGenres?.length) {
    const favOverlap = (movie.genres || []).filter((g) => userProfile.favouriteGenres.includes(g)).length;
    score += favOverlap * 4;
  }

  // Rating bonus
  if (movie.rating) {
    score += Math.min(18, Math.max(0, (movie.rating - 5) * 4));
  }

  // Popularity preference (underrated vs popular)
  if (intent.popularityPreference === 'underrated') {
    if (movie.voteCount >= 20 && movie.voteCount <= 2200 && movie.rating >= 7.0) score += 14;
    else if (movie.voteCount > 8000) score -= 8;
  } else if (intent.popularityPreference === 'popular') {
    if (movie.voteCount > 1500) score += 10;
  }

  // Industry match
  if (intent.industry && intent.industry !== 'Both' && movie.industry === intent.industry) {
    score += 12;
  }

  return Math.min(99, Math.max(52, Math.round(score)));
};

const buildFallbackExplanation = (movie, intent, userInput = {}) => {
  const parts = [];
  const genreText = movie.genres?.slice(0, 2).join(' & ') || 'compelling cinema';
  if (userInput.moods?.length) {
    parts.push(`A strong ${movie.industry === 'World' ? '' : `${movie.industry} `}${genreText} pick tailored for a ${userInput.moods.slice(0, 2).join(' and ').toLowerCase()} mood.`);
  } else {
    parts.push(`Stands out for its ${genreText.toLowerCase()} storytelling${movie.releaseYear ? ` (${movie.releaseYear})` : ''}.`);
  }
  if (movie.rating >= 7.5) {
    parts.push(`Highly rated at ${movie.rating}/10 on TMDB across ${movie.voteCount.toLocaleString()} votes.`);
  } else if (intent.popularityPreference === 'underrated') {
    parts.push(`An under-the-radar selection with a solid ${movie.rating}/10 TMDB score.`);
  } else if (movie.overview) {
    parts.push(movie.overview.split('.')[0] + '.');
  }
  return parts.join(' ');
};

const fetchCandidatePool = async (intent, userInput = {}, excludedTmdbIds = new Set()) => {
  const candidatesMap = new Map();
  const addMovies = (list = []) => {
    for (const m of list) {
      if (!m?.tmdbId || excludedTmdbIds.has(m.tmdbId)) continue;
      if (!m.posterPath) continue; // Keep visual quality high with verified posters
      if (!candidatesMap.has(m.tmdbId)) {
        candidatesMap.set(m.tmdbId, m);
      }
    }
  };

  // 1. If reference movie(s) mentioned (e.g., "like Drishyam", "like Inception"), pull TMDB recommendations first
  for (const refTitle of (intent.referenceTitles || []).slice(0, 2)) {
    try {
      const searchRes = await searchMovies(refTitle, 1);
      const top = searchRes.results[0];
      if (top) {
        const simRes = await getSimilarMovies(top.tmdbId, 1);
        addMovies(simRes.results);
      }
    } catch {
      // continue to discover pool
    }
  }

  // 2. Build TMDB discovery calls per requested industry
  const industriesToQuery =
    intent.industry === 'Bollywood'
      ? ['Bollywood']
      : intent.industry === 'Hollywood'
      ? ['Hollywood']
      : ['Bollywood', 'Hollywood'];

  const genreNames = [...new Set([...(intent.genres || []), ...(userInput.genres || [])])];
  const genreParam = genreNames.length ? genreNames.slice(0, 2).join(',') : undefined;
  const keywordIds = await searchKeywordIds(intent.keywords || []);

  const runtimeOpts = {};
  if (userInput.duration === 'short') runtimeOpts.runtimeMax = 100;
  else if (userInput.duration === 'medium') {
    runtimeOpts.runtimeMin = 95;
    runtimeOpts.runtimeMax = 140;
  } else if (userInput.duration === 'long') runtimeOpts.runtimeMin = 135;

  const yearOpts = {};
  if (userInput.era === 'classic') yearOpts.yearTo = 2005;
  else if (userInput.era === 'modern') yearOpts.yearFrom = 2015;
  if (intent.yearFrom) yearOpts.yearFrom = intent.yearFrom;
  if (intent.yearTo) yearOpts.yearTo = intent.yearTo;

  const minRating = Math.max(Number(userInput.minRating) || 0, intent.minRating ? Math.min(intent.minRating, 7.2) : 0);
  const sortBy = intent.popularityPreference === 'underrated' ? 'vote_average.desc' : 'popularity.desc';

  const discoverPromises = [];
  for (const ind of industriesToQuery) {
    const minVotes = ind === 'Bollywood' ? 20 : 120;
    const maxVotes = intent.popularityPreference === 'underrated' ? (ind === 'Bollywood' ? 500 : 2800) : undefined;

    discoverPromises.push(
      discoverMovies({
        industry: ind,
        genre: genreParam,
        minRating,
        minVotes,
        maxVotes,
        sortBy,
        language: userInput.language || undefined,
        actor: userInput.actor || undefined,
        director: userInput.director || undefined,
        ...runtimeOpts,
        ...yearOpts,
      })
    );

    if (keywordIds.length) {
      discoverPromises.push(
        discoverMovies({
          industry: ind,
          minRating: Math.max(5.5, minRating - 0.5),
          minVotes: ind === 'Bollywood' ? 10 : 50,
          includeKeywords: keywordIds.join('|'),
          sortBy: 'vote_average.desc',
        })
      );
    }
  }

  const results = await Promise.allSettled(discoverPromises);
  for (const r of results) {
    if (r.status === 'fulfilled') addMovies(r.value.results);
  }

  // Broaden fallback if filters were too tight (< 8 matches)
  if (candidatesMap.size < 8) {
    const broaden = await Promise.allSettled(
      industriesToQuery.map((ind) =>
        discoverMovies({
          industry: ind,
          genre: genreNames[0] || undefined,
          minVotes: ind === 'Bollywood' ? 15 : 80,
          sortBy: 'vote_average.desc',
        })
      )
    );
    for (const r of broaden) {
      if (r.status === 'fulfilled') addMovies(r.value.results);
    }
  }

  // Still under 6? Use primary genre across all cinema
  if (candidatesMap.size < 6 && genreNames[0]) {
    const wide = await discoverMovies({
      genre: genreNames[0],
      minVotes: 50,
      sortBy: 'popularity.desc',
    });
    addMovies(wide.results);
  }

  return [...candidatesMap.values()];
};

/**
 * Main AI Movie Finder pipeline:
 * 1. Interpret mood + preferences with Gemini (or deterministic fallback)
 * 2. Fetch real candidates from TMDB
 * 3. Pre-score & exclude disliked/not-interested movies
 * 4. Rank with Gemini strictly from fetched candidate TMDB IDs
 * 5. Validate every returned TMDB ID against the fetched pool (zero hallucinations)
 */
export const generateMoodRecommendations = async (input, userId = null) => {
  const cacheKey = hashKey('mood', { input, userId: userId || 'anon', omdbOnly: !isTmdbConfigured() });
  const cached = aiCache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  // Live Gemini + OMDb verification pipeline when TMDB_API_KEY is not yet configured
  if (!isTmdbConfigured() && isOmdbConfigured()) {
    const interpreted = await interpretPreferencesWithGemini(input, null, userId);
    const aiSuggest = await suggestTitlesWithGemini({
      request: { ...input, interpretedIntent: interpreted },
      purpose: 'omdb_mood_finder',
      userId,
    });
    let verified = aiSuggest.ok ? await verifyTitlesWithOmdb(aiSuggest.suggestions) : [];
    if (verified.length === 0) {
      const pool = await getOmdbDiscover({ industry: interpreted.industry, genre: interpreted.genres?.[0] });
      verified = pool.results.slice(0, 10).map((m) => ({
        ...m,
        matchScore: 84,
        explanation: buildFallbackExplanation(m, interpreted, input),
        moodTag: input.moods?.[0] || m.genres?.[0] || 'Curated Pick',
      }));
    }
    const payload = {
      engineUsed: aiSuggest.ok && verified.length ? 'gemini' : 'hybrid_fallback',
      dataSource: 'omdb',
      interpretedIntent: interpreted,
      curatorNote: aiSuggest.curatorNote || interpreted.summary,
      totalCandidatesEvaluated: verified.length,
      recommendations: verified,
      generatedAt: new Date().toISOString(),
    };
    aiCache.set(cacheKey, payload, env.aiCacheTtl);
    return payload;
  }

  const { profile, excludedTmdbIds } = await loadUserContext(userId);
  const interpretedIntent = await interpretPreferencesWithGemini(input, profile, userId);

  const rawPool = await fetchCandidatePool(interpretedIntent, input, excludedTmdbIds);
  const preRanked = rawPool
    .map((m) => ({ movie: m, baseScore: scoreCandidate(m, interpretedIntent, input, profile) }))
    .sort((a, b) => b.baseScore - a.baseScore)
    .slice(0, 24)
    .map((x) => x.movie);

  const candidateById = new Map(preRanked.map((m) => [m.tmdbId, m]));

  const geminiRank = await rankCandidatesWithGemini({
    candidates: preRanked,
    userInput: input,
    interpretedIntent,
    userProfile: profile,
    maxResults: 12,
    userId,
  });

  let validated = [];
  let curatorNote = '';
  let engineUsed = 'hybrid_fallback';

  if (geminiRank.ok && geminiRank.rankings.length > 0) {
    const seen = new Set();
    for (const item of geminiRank.rankings) {
      const id = Number(item.tmdbId);
      const realMovie = candidateById.get(id);
      // STRICT VALIDATION: drop any ID not in the real TMDB candidate map
      if (!realMovie || seen.has(id)) continue;
      seen.add(id);
      validated.push({
        ...realMovie,
        matchScore: Math.min(99, Math.max(60, Number(item.matchScore) || scoreCandidate(realMovie, interpretedIntent, input, profile))),
        explanation: String(item.explanation || buildFallbackExplanation(realMovie, interpretedIntent, input)),
        moodTag: String(item.moodTag || realMovie.genres?.[0] || 'Curated Pick'),
      });
    }
    if (validated.length > 0) {
      curatorNote = geminiRank.curatorNote;
      engineUsed = 'gemini';
    }
  }

  // Fallback ranking if Gemini was unavailable or returned no valid IDs
  if (validated.length === 0) {
    validated = preRanked.slice(0, 12).map((movie) => ({
      ...movie,
      matchScore: scoreCandidate(movie, interpretedIntent, input, profile),
      explanation: buildFallbackExplanation(movie, interpretedIntent, input),
      moodTag: input.moods?.[0] || movie.genres?.[0] || 'Recommended',
    }));
    curatorNote = interpretedIntent.summary;
  }

  const responsePayload = {
    engineUsed,
    interpretedIntent,
    curatorNote: curatorNote || interpretedIntent.summary,
    totalCandidatesEvaluated: rawPool.length,
    recommendations: validated,
    generatedAt: new Date().toISOString(),
  };

  aiCache.set(cacheKey, responsePayload, env.aiCacheTtl);

  if (isDbReady()) {
    RecommendationHistory.create({
      userId: userId || null,
      source: 'mood_finder',
      inputPreferences: input,
      interpretedIntent,
      recommendedMovieIds: validated.map((m) => m.tmdbId),
      recommendations: validated.slice(0, 12).map((m) => ({
        tmdbId: m.tmdbId,
        title: m.title,
        posterPath: m.posterPath,
        matchScore: m.matchScore,
        explanation: m.explanation,
      })),
      engineUsed,
    }).catch(() => {});
  }

  safeLogEvent({
    eventType: 'recommendation',
    service: engineUsed === 'gemini' ? 'gemini' : 'backend',
    userId,
    status: 'success',
    genres: interpretedIntent.genres || [],
    metadata: { source: 'mood_finder', count: validated.length },
  });

  return responsePayload;
};

/**
 * Ask Filmophile conversational assistant grounded strictly in TMDB data.
 */
export const handleAskFilmophile = async ({ message, history = [], userId = null }) => {
  // Cache identical first-turn or repeated Ask Filmophile queries to cut redundant Gemini calls
  const trimmedMsg = String(message || '').trim().toLowerCase();
  const canCache = history.length === 0 && trimmedMsg.length >= 4;
  const chatCacheKey = canCache ? hashKey('ask-chat', { q: trimmedMsg, userId: userId || 'anon', omdbOnly: !isTmdbConfigured() }) : null;
  if (chatCacheKey) {
    const cachedChat = aiCache.get(chatCacheKey);
    if (cachedChat) return { ...cachedChat, cached: true };
  }

  if (!isTmdbConfigured() && isOmdbConfigured()) {
    const interpreted = await interpretPreferencesWithGemini({ prompt: message }, null, userId);
    const aiSuggest = await suggestTitlesWithGemini({
      request: { message, recentConversation: history.slice(-4), interpreted },
      purpose: 'omdb_ask_filmophile',
      userId,
    });
    const verified = aiSuggest.ok ? await verifyTitlesWithOmdb(aiSuggest.suggestions.slice(0, 6)) : [];
    const out = {
      reply:
        aiSuggest.reply ||
        (verified.length
          ? `Here are ${verified.length} verified picks from OMDb matching "${message}".`
          : `I couldn't find verified matches for "${message}". Try mentioning a mood, genre, or industry.`),
      movies: verified,
      engineUsed: aiSuggest.ok ? 'gemini' : 'hybrid_fallback',
      dataSource: 'omdb',
      interpretedIntent: interpreted,
    };
    if (chatCacheKey) aiCache.set(chatCacheKey, out, env.aiCacheTtl);
    return out;
  }

  const { profile, excludedTmdbIds } = await loadUserContext(userId);
  const interpreted = await interpretPreferencesWithGemini({ prompt: message }, profile, userId);

  const pool = await fetchCandidatePool(interpreted, { moods: [] }, excludedTmdbIds);
  const topCandidates = pool
    .map((m) => ({ movie: m, baseScore: scoreCandidate(m, interpreted, {}, profile) }))
    .sort((a, b) => b.baseScore - a.baseScore)
    .slice(0, 20)
    .map((x) => x.movie);

  const byId = new Map(topCandidates.map((m) => [m.tmdbId, m]));
  const aiChat = await chatWithGemini({
    message,
    history,
    candidates: topCandidates,
    userProfile: profile,
    userId,
  });

  let selectedMovies = [];
  let reply = '';
  let engineUsed = 'hybrid_fallback';

  if (aiChat.ok && aiChat.reply) {
    const seen = new Set();
    for (const entry of aiChat.selectedMovies) {
      const id = Number(entry.tmdbId);
      const real = byId.get(id);
      if (!real || seen.has(id)) continue;
      seen.add(id);
      selectedMovies.push({
        ...real,
        explanation: String(entry.reason || buildFallbackExplanation(real, interpreted)),
      });
    }
    reply = aiChat.reply;
    engineUsed = 'gemini';
  }

  if (selectedMovies.length === 0) {
    selectedMovies = topCandidates.slice(0, 5).map((m) => ({
      ...m,
      explanation: buildFallbackExplanation(m, interpreted),
    }));
    reply = reply || (
      selectedMovies.length
        ? `Here are ${selectedMovies.length} verified picks from TMDB matching "${message}".`
        : `I couldn't find exact matches for "${message}". Try mentioning a genre, mood, or industry like Bollywood or Hollywood.`
    );
  }

  if (isDbReady()) {
    RecommendationHistory.create({
      userId: userId || null,
      source: 'ask_filmophile',
      inputPreferences: { message },
      interpretedIntent: interpreted,
      recommendedMovieIds: selectedMovies.map((m) => m.tmdbId),
      recommendations: selectedMovies.map((m) => ({
        tmdbId: m.tmdbId,
        title: m.title,
        posterPath: m.posterPath,
        matchScore: 88,
        explanation: m.explanation,
      })),
      engineUsed,
    }).catch(() => {});
  }

  const chatResult = {
    reply,
    movies: selectedMovies,
    engineUsed,
    interpretedIntent: interpreted,
  };
  if (chatCacheKey) aiCache.set(chatCacheKey, chatResult, env.aiCacheTtl);
  return chatResult;
};

/**
 * Two-Person Movie Matching ("Find a Movie Together").
 */
export const matchTwoUsers = async ({ personA, personB, userId = null }) => {
  const genresA = new Set(personA.genres || []);
  const genresB = new Set(personB.genres || []);
  const sharedGenres = [...genresA].filter((g) => genresB.has(g));
  const combinedGenres = [...new Set([...(personA.genres || []), ...(personB.genres || [])])];

  const industryA = personA.industry || 'Both';
  const industryB = personB.industry || 'Both';
  const sharedIndustry =
    industryA === industryB
      ? industryA
      : industryA === 'Both'
      ? industryB
      : industryB === 'Both'
      ? industryA
      : 'Both';

  const genreUnion = Math.max(1, combinedGenres.length);
  const genreRatio = sharedGenres.length / genreUnion;
  const industryBonus = industryA === industryB || industryA === 'Both' || industryB === 'Both' ? 22 : 8;
  const compatibilityScore = Math.min(98, Math.max(48, Math.round(45 + genreRatio * 35 + industryBonus)));

  const targetGenres = sharedGenres.length > 0 ? sharedGenres : combinedGenres.slice(0, 2);
  const moodOverlap = (personA.moods || []).filter((m) => (personB.moods || []).includes(m));
  const combinedMoods = moodOverlap.length ? moodOverlap : [...new Set([...(personA.moods || []), ...(personB.moods || [])])];

  const syntheticPrompt = `Find movies that satisfy BOTH viewers. ${personA.name || 'Person 1'} likes ${[...(personA.genres || [])].join(', ')} (${industryA}) and feels ${(personA.moods || []).join(', ') || 'open'}. ${personB.name || 'Person 2'} likes ${[...(personB.genres || [])].join(', ')} (${industryB}) and feels ${(personB.moods || []).join(', ') || 'open'}.`;

  const interpretedIntent = fallbackInterpretPreferences({
    industry: sharedIndustry,
    genres: targetGenres,
    moods: combinedMoods,
    prompt: syntheticPrompt,
  });

  if (!isTmdbConfigured() && isOmdbConfigured()) {
    const aiSuggest = await suggestTitlesWithGemini({
      request: { personA, personB, sharedGenres, sharedIndustry, instruction: syntheticPrompt },
      purpose: 'omdb_match',
      userId,
    });
    let recommendations = aiSuggest.ok ? await verifyTitlesWithOmdb(aiSuggest.suggestions.slice(0, 9)) : [];
    if (recommendations.length === 0) {
      const pool = await getOmdbDiscover({ industry: sharedIndustry, genre: targetGenres[0] });
      recommendations = pool.results.slice(0, 9).map((m) => ({
        ...m,
        matchScore: compatibilityScore,
        explanation: `Bridges ${personA.name || 'Viewer 1'} and ${personB.name || 'Viewer 2'} (${m.rating}/10 IMDb via OMDb).`,
        moodTag: sharedGenres[0] || m.genres?.[0] || 'Shared Pick',
      }));
    }
    return {
      compatibilityScore,
      sharedGenres,
      sharedIndustry,
      sharedMoods: moodOverlap,
      engineUsed: aiSuggest.ok ? 'gemini' : 'hybrid_fallback',
      dataSource: 'omdb',
      summary: aiSuggest.curatorNote || (
        sharedGenres.length
          ? `Strong overlap in ${sharedGenres.join(', ')} across ${sharedIndustry === 'Both' ? 'Bollywood & Hollywood' : sharedIndustry}.`
          : `Complementary tastes! Balancing both palettes across ${combinedGenres.slice(0, 3).join(', ')}.`
      ),
      recommendations,
    };
  }

  const pool = await fetchCandidatePool(interpretedIntent, { moods: combinedMoods, genres: targetGenres });
  const preRanked = pool
    .map((m) => ({ movie: m, baseScore: scoreCandidate(m, interpretedIntent, { moods: combinedMoods, genres: targetGenres }) }))
    .sort((a, b) => b.baseScore - a.baseScore)
    .slice(0, 28)
    .map((x) => x.movie);

  const byId = new Map(preRanked.map((m) => [m.tmdbId, m]));
  const aiRank = await rankCandidatesWithGemini({
    candidates: preRanked,
    userInput: { personA, personB, prompt: syntheticPrompt },
    interpretedIntent,
    maxResults: 9,
    userId,
  });

  let recommendations = [];
  let engineUsed = 'hybrid_fallback';
  if (aiRank.ok && aiRank.rankings.length) {
    const seen = new Set();
    for (const r of aiRank.rankings) {
      const id = Number(r.tmdbId);
      const real = byId.get(id);
      if (!real || seen.has(id)) continue;
      seen.add(id);
      recommendations.push({
        ...real,
        matchScore: Math.min(99, Math.max(65, Number(r.matchScore) || 85)),
        explanation: r.explanation,
        moodTag: r.moodTag || 'Shared Pick',
      });
    }
    if (recommendations.length) engineUsed = 'gemini';
  }

  if (recommendations.length === 0) {
    recommendations = preRanked.slice(0, 9).map((m) => ({
      ...m,
      matchScore: scoreCandidate(m, interpretedIntent, { moods: combinedMoods, genres: targetGenres }),
      explanation: `Bridges ${personA.name || 'Viewer 1'} and ${personB.name || 'Viewer 2'} through ${m.genres?.slice(0, 2).join(' & ') || 'broadly acclaimed'} storytelling (${m.rating}/10 TMDB).`,
      moodTag: sharedGenres[0] || m.genres?.[0] || 'Crowd Pleaser',
    }));
  }

  return {
    compatibilityScore,
    sharedGenres,
    sharedIndustry,
    sharedMoods: moodOverlap,
    engineUsed,
    summary: aiRank.curatorNote || (
      sharedGenres.length
        ? `Strong overlap in ${sharedGenres.join(', ')} across ${sharedIndustry === 'Both' ? 'Bollywood & Hollywood' : sharedIndustry}.`
        : `Complementary tastes! Balancing both palettes across ${combinedGenres.slice(0, 3).join(', ')}.`
    ),
    recommendations,
  };
};

/**
 * Lightweight personalized homepage shelf using user taste + TMDB discovery (no unnecessary Gemini call on every page load).
 */
export const getPersonalizedShelf = async (userId) => {
  const { profile, excludedTmdbIds } = await loadUserContext(userId);
  if (!profile) return [];

  const cacheKey = hashKey('home-shelf', {
    genres: profile.favouriteGenres.slice(0, 3),
    ind: profile.preferredIndustries,
    excludedCount: excludedTmdbIds.size,
  });
  const cached = aiCache.get(cacheKey);
  if (cached) return cached;

  const industry =
    profile.preferredIndustries?.length === 1 && profile.preferredIndustries[0] !== 'Both'
      ? profile.preferredIndustries[0]
      : undefined;

  const topGenre = profile.favouriteGenres?.find((g) => TMDB_GENRES[g]);
  const data = await discoverMovies({
    industry,
    genre: topGenre,
    sortBy: 'vote_average.desc',
    minRating: 7.0,
    minVotes: industry === 'Bollywood' ? 25 : 200,
  });

  const filtered = data.results.filter((m) => !excludedTmdbIds.has(m.tmdbId)).slice(0, 14);
  aiCache.set(cacheKey, filtered, env.tmdbCacheTtl);
  return filtered;
};
