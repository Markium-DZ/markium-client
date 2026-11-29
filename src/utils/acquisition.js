// First-touch marketing attribution (e.g. a merchant arriving from markium.online/sell).
// Captured on the first dashboard visit that carries utm_* params, kept 30 days, sent with signup.
// Storage can be unavailable (private mode, disabled storage): every access is guarded so it never
// breaks the app or a signup.

const STORAGE_KEY = 'mk_acquisition';
const TTL_MS = 30 * 24 * 3600 * 1000;
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

// Reading `localStorage` itself throws (SecurityError) when the browser blocks site data — resolve it guarded.
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function safeGet(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function safeSet(storage, value) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // storage unavailable: attribution is best-effort
  }
}

function isFresh(entry, now) {
  const seen = Date.parse(entry?.first_seen_at);
  return Number.isFinite(seen) && now - seen <= TTL_MS;
}

export function readAcquisition({ storage = defaultStorage(), now = Date.now() } = {}) {
  if (!storage) return null;
  const entry = safeGet(storage);
  return entry && isFresh(entry, now) ? entry : null;
}

export function captureAcquisition({
  location = globalThis.location,
  referrer = globalThis.document?.referrer ?? '',
  storage = defaultStorage(),
  now = Date.now(),
} = {}) {
  if (!storage || !location || readAcquisition({ storage, now })) return;

  const params = new URLSearchParams(location.search);
  const utm = Object.fromEntries(UTM_KEYS.filter((key) => params.get(key)).map((key) => [key, params.get(key)]));
  if (Object.keys(utm).length === 0) return;

  safeSet(storage, {
    ...utm,
    landing_url: location.href,
    ...(referrer ? { referrer } : {}),
    first_seen_at: new Date(now).toISOString(),
  });
}
