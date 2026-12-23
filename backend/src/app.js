import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isGeminiConfigured, isOmdbConfigured, isTmdbConfigured, isYoutubeConfigured } from './config/env.js';
import { connectDB, getDbStatus, isDbReady } from './config/db.js';
import { isMongoConfigured } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import movieRoutes from './routes/movieRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import userRoutes from './routes/userRoutes.js';
import watchlistRoutes from './routes/watchlistRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import freeMovieRoutes from './routes/freeMovieRoutes.js';
import seriesRoutes from './routes/seriesRoutes.js';

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = env.clientUrl.split(',').map((s) => s.trim());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      if (!env.isProd && origin.startsWith('http://localhost:')) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
if (!env.isProd) {
  app.use(morgan('dev'));
}

app.use('/api', apiLimiter);

// Ensure MongoDB connection in serverless runtimes (lazy & cached across warm invocations)
let dbConnectPromise = null;
app.use('/api', async (req, res, next) => {
  if (process.env.VERCEL && isMongoConfigured() && !isDbReady()) {
    try {
      if (!dbConnectPromise) {
        dbConnectPromise = connectDB().finally(() => {
          dbConnectPromise = null;
        });
      }
      await dbConnectPromise;
    } catch {
      // Routes that need DB return clean 503 via requireDb/protect
    }
  }
  return next();
});

// Health & integration status endpoint (never reveals secret values)
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'FILMOPHILE API',
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: getDbStatus(),
    integrations: {
      tmdb: isTmdbConfigured(),
      gemini: isGeminiConfigured(),
      omdb: isOmdbConfigured(),
      youtube: isYoutubeConfigured(),
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/user', userRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/free-movies', freeMovieRoutes);
app.use('/api/series', seriesRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
