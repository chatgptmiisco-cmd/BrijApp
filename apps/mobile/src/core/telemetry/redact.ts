/**
 * Log/diagnostic redaction (spec §15.2, §15.3, PRIV-T04). Anything that can reveal a pilgrim's
 * location, phone number, OTP or credentials must never reach logs, crash reports or analytics.
 *
 * Two layers: (1) by KEY NAME, so structured values are dropped wholesale; (2) by VALUE PATTERN, so
 * secrets embedded in free-text strings (error messages, URLs) are scrubbed too. This is a safety
 * net, not permission to log sensitive data: do not pass it to a logger in the first place.
 */

export const REDACTED = '[REDACTED]';

/** Keys matched exactly (case-insensitive, ignoring `_`/`-`). */
const EXACT_KEYS = new Set([
  'lat',
  'lng',
  'lon',
  'latitude',
  'longitude',
  'coords',
  'coordinates',
  'position',
  'location',
  'latlng',
  'email',
  'otp',
  'pin',
  'phone',
  'mobile',
  'msisdn',
]);

/** Keys matched when they CONTAIN one of these fragments. */
const KEY_FRAGMENTS = [
  'token',
  'secret',
  'password',
  'passcode',
  'authorization',
  'cookie',
  'apikey',
  'servicerole',
  'otpcode',
  'phonenumber',
  'privatekey',
];

function normaliseKey(key: string): string {
  return key.toLowerCase().replace(/[_\-\s]/g, '');
}

export function isSensitiveKey(key: string): boolean {
  const k = normaliseKey(key);
  return EXACT_KEYS.has(k) || KEY_FRAGMENTS.some((f) => k.includes(f));
}

const VALUE_PATTERNS: readonly RegExp[] = [
  // JWT (header.payload.signature)
  /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g,
  // Authorization header values / bearer tokens
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  // Supabase new-style keys
  /\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{4,}/g,
  // E.164 phone numbers
  /\+\d[\d\s-]{7,16}\d/g,
  // decimal coordinate pairs such as "27.4983, 77.4655"
  /-?\d{1,3}\.\d{4,}\s*[,;]\s*-?\d{1,3}\.\d{4,}/g,
];

export function redactString(value: string): string {
  return VALUE_PATTERNS.reduce((acc, re) => acc.replace(re, REDACTED), value);
}

const MAX_DEPTH = 6;

/**
 * Returns a deep copy that is safe to log. Never throws; handles cycles, Errors (stack dropped),
 * and over-deep structures.
 */
export function redact(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (typeof value === 'string') return redactString(value);
  if (value === null || typeof value !== 'object') {
    return typeof value === 'function' ? '[Function]' : value;
  }
  if (depth >= MAX_DEPTH) return '[Truncated]';
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (value instanceof Error) {
    return { name: value.name, message: redactString(value.message) };
  }
  if (Array.isArray(value)) {
    return value.map((item) => redact(item, depth + 1, seen));
  }
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = isSensitiveKey(key) ? REDACTED : redact(v, depth + 1, seen);
  }
  return out;
}
