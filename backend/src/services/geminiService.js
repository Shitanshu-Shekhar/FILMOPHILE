import { GoogleGenAI } from '@google/genai';
import { env, isGeminiConfigured } from '../config/env.js';
import { MOOD_TO_PROFILE, TMDB_GENRES } from '../config/constants.js';
import { safeLogEvent } from './analyticsService.js';

let clientInstance = null;

const getGeminiClient = () => {
  if (!isGeminiConfigured()) return null;
  if (!clientInstance) {
    clientInstance = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return clientInstance;
};

const extractJson = (text) => {
  if (!text) return null;
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
};

const callGeminiJson = async ({ prompt, systemInstruction, userId = null, purpose = 'recommendation' }) => {
  const ai = getGeminiClient();
  if (!ai) return { ok: false, data: null, reason: 'GEMINI_NOT_CONFIGURED' };

  const startedAt = Date.now();
  const timeoutMs = 12000;
  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: env.geminiModel,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.35,
        },
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), timeoutMs)),
    ]);
    const rawText = response.text || '';
    const parsed = extractJson(rawText);
    safeLogEvent({
      eventType: 'ai_call',
      service: 'gemini',
      userId,
      status: parsed ? 'success' : 'fallback',
      latencyMs: Date.now() - startedAt,
      metadata: { purpose, model: env.geminiModel },
    });
    if (!parsed) return { ok: false, data: null, reason: 'INVALID_JSON' };
    return { ok: true, data: parsed };
  } catch (err) {
    safeLogEvent({
      eventType: 'api_error',
      service: 'gemini',
      userId,
      status: 'error',
      latencyMs: Date.now() - startedAt,
      errorMessage: err.message,
      metadata: { purpose },
    });
    return { ok: false, data: null, reason: err.message };
  }
};

/**
 * Deterministic fallback intent parser when Gemini is unconfigured or unavailable.
 */
export const fallbackInterpretPreferences = (input = {}) => {
  const {
    moods = [],
    industry = 'Both',
    genres = [],
    prompt = '',
    minRating,
    yearFrom,
    yearTo,
    popularityPreference,
    language,
  } = input;

  const text = String(prompt || '').toLowerCase();
  const detectedGenres = new Set(genres);
  let detectedIndustry = industry || 'Both';
  const keywords = [];

  if (text.includes('bollywood') || text.includes('hindi')) detectedIndustry = 'Bollywood';
  else if (text.includes('hollywood') || text.includes('english')) detectedIndustry = 'Hollywood';

  const keywordGenreMap = [
    { terms: ['thriller', 'suspense', 'twist', 'drishyam', 'shocking ending'], genre: 'Thriller' },
    { terms: ['psychological', 'mind-bending', 'mind bending'], genre: 'Psychological thriller' },
    { terms: ['sci-fi', 'science fiction', 'science-fiction', 'space', 'time travel', 'interstellar', 'inception'], genre: 'Sci-Fi' },
    { terms: ['romantic', 'romance', 'love story'], genre: 'Romance' },
    { terms: ['horror', 'scary', 'ghost', 'haunted'], genre: 'Horror' },
    { terms: ['comedy', 'funny', 'laugh'], genre: 'Comedy' },
    { terms: ['crime', 'detective', 'murder', 'heist', 'mafia'], genre: 'Crime' },
    { terms: ['mystery', 'whodunit', 'investigation'], genre: 'Mystery' },
    { terms: ['action', 'fight', 'explosion'], genre: 'Action' },
    { terms: ['emotional', 'tearjerker', 'inspiring', 'sad'], genre: 'Drama' },
    { terms: ['family', 'wholesome', 'kids'], genre: 'Family' },
    { terms: ['fantasy', 'magic'], genre: 'Fantasy' },
    { terms: ['biography', 'biopic', 'true story'], genre: 'Biography' },
    { terms: ['adventure', 'journey'], genre: 'Adventure' },
  ];

  for (const entry of keywordGenreMap) {
    if (entry.terms.some((t) => text.includes(t))) {
      detectedGenres.add(entry.genre);
    }
  }

  for (const mood of moods) {
    const profile = MOOD_TO_PROFILE[mood];
    if (profile) {
      keywords.push(...profile.keywords.slice(0, 1));
    }
  }

  const detectedPopularity =
    popularityPreference ||
    (text.includes('underrated') || text.includes('hidden gem') ? 'underrated' : text.includes('popular') ? 'popular' : 'any');

  let inferredYearFrom = yearFrom ? Number(yearFrom) : null;
  let inferredYearTo = yearTo ? Number(yearTo) : null;
  const afterMatch = text.match(/after\s+(19\d\d|20\d\d)/);
  const beforeMatch = text.match(/before\s+(19\d\d|20\d\d)/);
  if (afterMatch && !inferredYearFrom) inferredYearFrom = Number(afterMatch[1]);
  if (beforeMatch && !inferredYearTo) inferredYearTo = Number(beforeMatch[1]);

  // Extract potential movie reference for TMDB similarity search (e.g., "like Inception")
  const likeMatch = String(prompt || '').match(/(?:like|similar to)\s+["']?([A-Za-z0-9\s:'.-]{2,35})/i);
  const referenceTitles = likeMatch
    ? [likeMatch[1].replace(/\b(with|and|that|but|in|from|where|on|for)\b.*$/i, '').trim()].filter(Boolean)
    : [];

  return {
    summary: prompt
      ? `Finding ${detectedIndustry === 'Both' ? 'Bollywood & Hollywood' : detectedIndustry} films matching "${prompt.slice(0, 90)}"`
      : `Curating ${detectedIndustry === 'Both' ? 'cinema' : detectedIndustry} for your ${moods.length ? moods.join(', ') : 'current'} mood.`,
    industry: detectedIndustry,
    genres: [...detectedGenres].filter((g) => TMDB_GENRES[g] || g === 'Psychological thriller' || g === 'Biography'),
    language: language || null,
    keywords: [...new Set(keywords)].slice(0, 4),
    referenceTitles,
    minRating: Number(minRating) || 6.5,
    yearFrom: inferredYearFrom,
    yearTo: inferredYearTo,
    popularityPreference: detectedPopularity,
    emotionalTone: moods.join(', ') || 'balanced',
    engineUsed: 'hybrid_fallback',
  };
};

/**
 * Step 1 of AI pipeline: Ask Gemini to translate user mood + preferences + free text into structured TMDB query parameters.
 */
export const interpretPreferencesWithGemini = async (input = {}, userProfile = null, userId = null) => {
  const systemInstruction = `You are FILMOPHILE's cinema intelligence engine. Interpret a user's mood, structured preferences, and natural-language request into STRICT JSON search parameters for TMDB.
Rules:
- NEVER invent fake movie metadata or streaming links.
- Use only these genre labels: Action, Adventure, Animation, Comedy, Crime, Documentary, Drama, Family, Fantasy, History, Horror, Music, Mystery, Romance, Sci-Fi, Thriller, War, Western.
- industry must be "Bollywood", "Hollywood", or "Both".
- If the user mentions a reference movie like "like Drishyam" or "similar to Inception", put its clean title in referenceTitles.
- Keep keywords short (1-2 words, e.g., "twist", "heist", "time travel").
Return JSON with keys:
{
  "summary": string,
  "industry": "Bollywood" | "Hollywood" | "Both",
  "genres": string[],
  "language": string | null,
  "keywords": string[],
  "referenceTitles": string[],
  "minRating": number,
  "yearFrom": number | null,
  "yearTo": number | null,
  "popularityPreference": "any" | "popular" | "underrated",
  "emotionalTone": string
}`;

  const prompt = JSON.stringify({
    request: input,
    userTasteProfile: userProfile
      ? {
          favouriteGenres: userProfile.favouriteGenres || [],
          preferredIndustries: userProfile.preferredIndustries || [],
          favouriteActors: userProfile.favouriteActors || [],
          favouriteDirectors: userProfile.favouriteDirectors || [],
        }
      : null,
  });

  const res = await callGeminiJson({
    prompt,
    systemInstruction,
    userId,
    purpose: 'interpret_preferences',
  });

  if (!res.ok) {
    return fallbackInterpretPreferences(input);
  }

  const d = res.data;
  return {
    summary: String(d.summary || 'Tailored picks based on your mood and taste.'),
    industry: ['Bollywood', 'Hollywood', 'Both'].includes(d.industry) ? d.industry : (input.industry || 'Both'),
    genres: Array.isArray(d.genres) ? d.genres.filter((g) => TMDB_GENRES[g]) : (input.genres || []),
    language: d.language || input.language || null,
    keywords: Array.isArray(d.keywords) ? d.keywords.slice(0, 4) : [],
    referenceTitles: Array.isArray(d.referenceTitles) ? d.referenceTitles.slice(0, 2) : [],
    minRating: typeof d.minRating === 'number' ? Math.max(0, Math.min(9, d.minRating)) : (Number(input.minRating) || 6.5),
    yearFrom: d.yearFrom ? Number(d.yearFrom) : (input.yearFrom ? Number(input.yearFrom) : null),
    yearTo: d.yearTo ? Number(d.yearTo) : (input.yearTo ? Number(input.yearTo) : null),
    popularityPreference: ['any', 'popular', 'underrated'].includes(d.popularityPreference) ? d.popularityPreference : 'any',
    emotionalTone: String(d.emotionalTone || ''),
    engineUsed: 'gemini',
  };
};

/**
 * Step 2 of AI pipeline: Rank ONLY the provided real TMDB candidates by tmdbId and write grounded explanations.
 */
export const rankCandidatesWithGemini = async ({ candidates, userInput, interpretedIntent, userProfile, maxResults = 10, userId = null }) => {
  if (!candidates.length) return { ok: false, rankings: [] };

  const compactCandidates = candidates.slice(0, 24).map((m) => ({
    tmdbId: m.tmdbId,
    title: m.title,
    year: m.releaseYear,
    industry: m.industry,
    genres: m.genres,
    rating: m.rating,
    voteCount: m.voteCount,
    overview: (m.overview || '').slice(0, 160),
  }));

  const systemInstruction = `You are FILMOPHILE, a master film curator.
CRITICAL RULES:
1. You may ONLY select and rank movies from the provided "candidates" array.
2. NEVER invent, add, or alter any tmdbId, title, rating, or release year.
3. Return strict JSON:
{
  "curatorNote": string (1-2 sentences setting the mood for this selection),
  "recommendations": [
    {
      "tmdbId": number (must exist EXACTLY in candidates),
      "matchScore": number (60 to 99),
      "explanation": string (2 concise, insightful sentences explaining WHY this real film fits the user's mood, taste, and request — avoid spoilers),
      "moodTag": string (2-3 word label like "Slow-Burn Suspense")
    }
  ]
}
Select up to ${maxResults} best-matching distinct movies in ranked order.`;

  const prompt = JSON.stringify({
    userInput,
    interpretedIntent,
    userTaste: userProfile
      ? {
          favouriteGenres: userProfile.favouriteGenres || [],
          favouriteActors: userProfile.favouriteActors || [],
          favouriteDirectors: userProfile.favouriteDirectors || [],
        }
      : null,
    candidates: compactCandidates,
  });

  const res = await callGeminiJson({
    prompt,
    systemInstruction,
    userId,
    purpose: 'rank_candidates',
  });

  if (!res.ok || !Array.isArray(res.data?.recommendations)) {
    return { ok: false, rankings: [], curatorNote: '' };
  }

  return {
    ok: true,
    curatorNote: String(res.data.curatorNote || ''),
    rankings: res.data.recommendations,
  };
};

/**
 * Conversational reply grounded strictly in real TMDB candidates for "Ask Filmophile".
 */
export const chatWithGemini = async ({ message, history = [], candidates = [], userProfile = null, userId = null }) => {
  const compactCandidates = candidates.slice(0, 20).map((m) => ({
    tmdbId: m.tmdbId,
    title: m.title,
    year: m.releaseYear,
    industry: m.industry,
    genres: m.genres,
    rating: m.rating,
    overview: (m.overview || '').slice(0, 180),
  }));

  const systemInstruction = `You are "Ask Filmophile", a warm, deeply knowledgeable cinema companion.
CRITICAL RULES:
- Only recommend movies that appear in the provided "candidates" list.
- NEVER invent titles, ratings, streaming platforms, or URLs.
- Keep your reply concise, refined, and engaging (2-4 sentences plus brief rationale).
- Return strict JSON:
{
  "reply": string,
  "selectedMovies": [
    {
      "tmdbId": number (must exist EXACTLY in candidates),
      "reason": string (1 crisp sentence why it fits)
    }
  ]
}`;

  const prompt = JSON.stringify({
    recentConversation: history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
    userMessage: message,
    userTaste: userProfile ? { favouriteGenres: userProfile.favouriteGenres, preferredIndustries: userProfile.preferredIndustries } : null,
    candidates: compactCandidates,
  });

  const res = await callGeminiJson({
    prompt,
    systemInstruction,
    userId,
    purpose: 'ask_filmophile_chat',
  });

  if (!res.ok) return { ok: false };
  return {
    ok: true,
    reply: String(res.data.reply || ''),
    selectedMovies: Array.isArray(res.data.selectedMovies) ? res.data.selectedMovies : [],
  };
};

/**
 * Fallback discovery helper when TMDB is not configured yet:
 * Ask Gemini for real movie title/year suggestions, then every single suggestion
 * MUST be live-verified against OMDb API before being returned to the user.
 */
export const suggestTitlesWithGemini = async ({ request, purpose = 'omdb_mood_finder', userId = null }) => {
  const systemInstruction = `You are FILMOPHILE, a cinema expert. Suggest up to 10 real, well-verified Bollywood and/or Hollywood feature films matching the user's request.
Return strict JSON:
{
  "curatorNote": string (1-2 sentences setting the mood),
  "reply": string (2-3 crisp conversational sentences if this is a chat),
  "suggestions": [
    {
      "title": string (exact official IMDb/theatrical title),
      "year": number (release year),
      "matchScore": number (70 to 99),
      "moodTag": string (2-3 words),
      "explanation": string (1-2 concise sentences explaining why it fits, spoiler-free)
    }
  ]
}
Never invent fictional movies. Only suggest real released films.`;

  const res = await callGeminiJson({
    prompt: JSON.stringify(request),
    systemInstruction,
    userId,
    purpose,
  });

  if (!res.ok || !Array.isArray(res.data?.suggestions)) {
    return { ok: false, suggestions: [], curatorNote: '', reply: '' };
  }
  return {
    ok: true,
    curatorNote: String(res.data.curatorNote || ''),
    reply: String(res.data.reply || ''),
    suggestions: res.data.suggestions,
  };
};
