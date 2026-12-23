import ApiEventLog from '../models/ApiEventLog.js';
import { isDbReady } from '../config/db.js';

export const logEvent = async (payload) => {
  if (!isDbReady()) return;
  try {
    await ApiEventLog.create(payload);
  } catch (err) {
    // Non-blocking telemetry
    if (process.env.NODE_ENV === 'development') {
      console.warn('[Analytics] Failed to log event:', err.message);
    }
  }
};

export const safeLogEvent = (payload) => {
  void logEvent(payload);
};
