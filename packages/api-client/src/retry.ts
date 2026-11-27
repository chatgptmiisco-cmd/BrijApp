/**
 * Whether a failed request may be retried automatically (capped, with jitter) per spec §14.3.
 * Network failure (status undefined), 408, 429 and 5xx are retryable; validation, auth, ownership
 * and conflict errors need user or engineering action.
 */
export function isRetryableStatus(status: number | undefined): boolean {
  if (status === undefined) return true;
  return status === 408 || status === 429 || status >= 500;
}

/** Exponential backoff with full jitter. `random` is injectable for deterministic checks. */
export function backoffDelayMs(
  attempt: number,
  options: { baseMs?: number; maxMs?: number; random?: () => number } = {},
): number {
  const { baseMs = 1000, maxMs = 5 * 60 * 1000, random = Math.random } = options;
  const exp = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt));
  return Math.floor(random() * exp);
}
