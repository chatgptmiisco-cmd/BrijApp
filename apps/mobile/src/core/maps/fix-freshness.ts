/**
 * Is a device position fresh enough to be shown as "your location"? A cached last-known position can
 * be hours old and far away, so it is labelled as old instead of being passed off as a live fix.
 */
export type FixFreshness = 'fresh' | 'stale';

/** Older than this and the position is called "last known" in the UI. */
export const FRESH_WITHIN_MS = 2 * 60 * 1000;
/** Last-known positions older than this are not shown at all (too likely to mislead). */
export const DISCARD_AFTER_MS = 6 * 60 * 60 * 1000;

export function classifyFix(timestampMs: number, nowMs: number): FixFreshness | 'discard' {
  const age = nowMs - timestampMs;
  if (!Number.isFinite(age) || age < -60_000) return 'discard'; // timestamp from the future: clock problem
  if (age > DISCARD_AFTER_MS) return 'discard';
  return age <= FRESH_WITHIN_MS ? 'fresh' : 'stale';
}
