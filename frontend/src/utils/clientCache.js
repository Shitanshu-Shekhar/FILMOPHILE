/**
 * Lightweight bounded in-memory GET cache for instant tab switching (0ms) and zero duplicate API calls.
 */
const cache = new Map();
const MAX_ENTRIES = 120;

export const getCached = (key) => {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  // LRU bump
  cache.delete(key);
  cache.set(key, entry);
  return entry.value;
};

export const setCached = (key, value, ttlMs = 5 * 60 * 1000) => {
  if (cache.size >= MAX_ENTRIES && !cache.has(key)) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
};

export const cachedRequest = async (key, fetcher, ttlMs = 5 * 60 * 1000) => {
  const hit = getCached(key);
  if (hit !== undefined) return hit;
  const value = await fetcher();
  setCached(key, value, ttlMs);
  return value;
};
