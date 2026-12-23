/**
 * Lightweight bounded in-memory TTL cache for read-only aggregate responses.
 * Never store user-specific secrets, auth decisions, or cross-tenant private data.
 */
const store = new Map();
const MAX_ENTRIES = 200;

export function getCachedValue(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

export function setCachedValue(key, value, ttlMs = 15000) {
  if (store.size >= MAX_ENTRIES) {
    const firstKey = store.keys().next().value;
    if (firstKey !== undefined) store.delete(firstKey);
  }
  store.set(key, {
    value,
    expiresAt: Date.now() + Math.max(1000, ttlMs),
  });
}

export function invalidateCacheByPrefix(prefix) {
  for (const key of store.keys()) {
    if (String(key).startsWith(prefix)) {
      store.delete(key);
    }
  }
}

export function clearAllCache() {
  store.clear();
}
