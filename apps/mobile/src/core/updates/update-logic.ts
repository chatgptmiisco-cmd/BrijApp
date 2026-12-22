/** Pure helpers for app updates (no native code, so they can be unit-tested). */

/** A check is skipped when the last one was less than `minGapMs` ago, so coming back to the app again and again does not hammer the server. */
export function shouldCheck(lastCheckMs: number | null, nowMs: number, minGapMs: number): boolean {
  return lastCheckMs === null || nowMs - lastCheckMs >= minGapMs;
}

/** The first eight characters of an update id, enough to tell two updates apart on the About screen. */
export function shortUpdateId(id: string | null): string | null {
  return id ? id.replace(/-/g, '').slice(0, 8) : null;
}

export type UpdateOutcome = 'off' | 'none' | 'ready' | 'error';
