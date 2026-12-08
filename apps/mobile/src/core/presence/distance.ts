import { haversineMeters, type Fix } from '@mera-braj/tracking-core';

/**
 * Daily distance from the always-on location, kept deliberately simple and conservative. It is NOT the
 * Yatra route pipeline: nothing is stored about the route, only the running total per day.
 *
 * ALL THRESHOLDS ARE ENGINEERING HYPOTHESES to be tuned on real walks and drives (same status as the
 * Yatra pipeline thresholds). The rules, in order:
 *  - a fix with no accuracy, or worse than MAX_ACCURACY_M, is ignored;
 *  - a fix older than the last one is ignored;
 *  - after a gap longer than MAX_GAP_MS nothing is added (the distance travelled meanwhile is unknown
 *    and is never guessed; the person is simply "re-located");
 *  - an implausible speed is treated as a jump: nothing is added;
 *  - a move smaller than the combined position error is treated as standing still and does NOT move the
 *    reference point, so slow real movement still adds up once it clears the noise.
 */
export const MAX_ACCURACY_M = 100;
export const MAX_GAP_MS = 30 * 60 * 1000;
export const MAX_SPEED_MPS = 55;
export const MIN_STEP_M = 15;

export interface Cursor {
  readonly latitude: number;
  readonly longitude: number;
  readonly timestampMs: number;
  readonly accuracyM: number;
}

export interface StepResult {
  /** Metres to add to the day of `fix`. Always >= 0. */
  readonly addedM: number;
  /** The new reference point (unchanged when the fix was ignored or only noise). */
  readonly cursor: Cursor | null;
  /** True when this fix became the new reference point (so its town may be re-evaluated). */
  readonly accepted: boolean;
}

export function stepDistance(prev: Cursor | null, fix: Fix): StepResult {
  if (fix.accuracyM === null || fix.accuracyM < 0 || fix.accuracyM > MAX_ACCURACY_M) {
    return { addedM: 0, cursor: prev, accepted: false };
  }
  const here: Cursor = {
    latitude: fix.latitude,
    longitude: fix.longitude,
    timestampMs: fix.timestampMs,
    accuracyM: fix.accuracyM,
  };
  if (!prev) return { addedM: 0, cursor: here, accepted: true };

  const dt = here.timestampMs - prev.timestampMs;
  if (dt <= 0) return { addedM: 0, cursor: prev, accepted: false };
  if (dt > MAX_GAP_MS) return { addedM: 0, cursor: here, accepted: true };

  const distance = haversineMeters(prev, here);
  if (distance / (dt / 1000) > MAX_SPEED_MPS) return { addedM: 0, cursor: here, accepted: true };

  const noise = Math.max(MIN_STEP_M, (prev.accuracyM + here.accuracyM) / 2);
  if (distance < noise) return { addedM: 0, cursor: prev, accepted: false };
  return { addedM: distance, cursor: here, accepted: true };
}
