import dotenv from 'dotenv';
dotenv.config();

const parseList = (value) =>
  (value || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  mongodbUri: process.env.MONGODB_URI || '',

  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'filmophile-dev-only-insecure-secret-change-in-env'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminEmails: parseList(process.env.ADMIN_EMAILS),

  tmdbApiKey: process.env.TMDB_API_KEY || '',
  tmdbReadAccessToken: process.env.TMDB_READ_ACCESS_TOKEN || '',
  tmdbBaseUrl: 'https://api.themoviedb.org/3',
  tmdbImageBaseUrl: 'https://image.tmdb.org/t/p',

  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',

  omdbApiKey: process.env.OMDB_API_KEY || '',
  youtubeApiKey: process.env.YOUTUBE_API_KEY || '',

  defaultRegion: (process.env.DEFAULT_REGION || 'IN').toUpperCase(),

  tmdbCacheTtl: Number(process.env.TMDB_CACHE_TTL) || 3600,
  trendingCacheTtl: Number(process.env.TRENDING_CACHE_TTL) || 1800, // 30 min
  popularCacheTtl: Number(process.env.POPULAR_CACHE_TTL) || 3600, // 1 hour
  movieDetailsCacheTtl: Number(process.env.MOVIE_DETAILS_CACHE_TTL) || 86400, // 24 hours
  genreCacheTtl: Number(process.env.GENRE_CACHE_TTL) || 604800, // 7 days
  aiCacheTtl: Number(process.env.AI_CACHE_TTL) || 3600, // 1 hour
  streamingCacheTtl: Number(process.env.STREAMING_CACHE_TTL) || 43200, // 12 hours
};

export const isTmdbConfigured = () => Boolean(env.tmdbApiKey || env.tmdbReadAccessToken);
export const isGeminiConfigured = () => Boolean(env.geminiApiKey);
export const isOmdbConfigured = () => Boolean(env.omdbApiKey);
export const isYoutubeConfigured = () => Boolean(env.youtubeApiKey);
export const isMongoConfigured = () => Boolean(env.mongodbUri);
