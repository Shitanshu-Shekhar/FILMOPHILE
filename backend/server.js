import app from './src/app.js';
import { connectDB } from './src/config/db.js';
import { env, isGeminiConfigured, isTmdbConfigured } from './src/config/env.js';

const startServer = async () => {
  await connectDB();

  const server = app.listen(env.port, () => {
    console.log('');
    console.log('=====================================================');
    console.log('  FILMOPHILE API — "Where Every Mood Finds Its Movie"');
    console.log(`  Listening on: http://localhost:${env.port}`);
    console.log(`  Environment : ${env.nodeEnv}`);
    console.log(`  TMDB API    : ${isTmdbConfigured() ? 'Configured' : 'Missing (add TMDB_API_KEY)'}`);
    console.log(`  Gemini AI   : ${isGeminiConfigured() ? 'Configured' : 'Fallback mode (add GEMINI_API_KEY)'}`);
    console.log('=====================================================');
    console.log('');
  });

  const shutdown = () => {
    console.log('\n[Server] Shutting down gracefully...');
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

// Only start HTTP listener when running outside Vercel serverless runtime
if (!process.env.VERCEL) {
  startServer();
}

export default app;
