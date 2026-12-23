import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { isDbReady } from '../config/db.js';
import User from '../models/User.js';
import { AppError } from '../utils/errors.js';

const extractToken = (req) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
};

export const requireDb = (req, res, next) => {
  if (!isDbReady()) {
    return next(
      new AppError(
        'Database is not connected. Please configure MONGODB_URI in backend/.env to enable accounts, watchlists, and personalization.',
        503,
        'DB_NOT_CONNECTED'
      )
    );
  }
  return next();
};

export const protect = async (req, res, next) => {
  try {
    if (!isDbReady()) {
      return next(new AppError('Database is not connected.', 503, 'DB_NOT_CONNECTED'));
    }

    const token = extractToken(req);
    if (!token) {
      return next(new AppError('Authentication required. Please sign in.', 401, 'AUTH_REQUIRED'));
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      return next(new AppError('Account no longer exists.', 401, 'USER_NOT_FOUND'));
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Session expired. Please sign in again.', 401, 'TOKEN_EXPIRED'));
    }
    return next(new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN'));
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    if (!isDbReady()) return next();
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.id).select('-passwordHash');
    if (user) req.user = user;
  } catch {
    // Optional auth fails silently
  }
  return next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Administrator access required.', 403, 'ADMIN_REQUIRED'));
  }
  return next();
};
