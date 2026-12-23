import mongoose from 'mongoose';
import { env, isMongoConfigured } from './env.js';

let isConnected = false;

export const getDbStatus = () => ({
  configured: isMongoConfigured(),
  connected: mongoose.connection.readyState === 1,
  readyState: mongoose.connection.readyState,
});

export const connectDB = async () => {
  if (!isMongoConfigured()) {
    console.warn('[DB] MONGODB_URI is not configured. Auth, Watchlist, Movie DNA, and Admin analytics will return 503 until configured.');
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    isConnected = true;
    console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
    return true;
  } catch (err) {
    isConnected = false;
    console.error('[DB] MongoDB connection failed:', err.message);
    return false;
  }
};

mongoose.connection.on('disconnected', () => {
  isConnected = false;
});

mongoose.connection.on('connected', () => {
  isConnected = true;
});

export const isDbReady = () => isConnected && mongoose.connection.readyState === 1;
