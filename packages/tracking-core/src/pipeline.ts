import { haversineMeters, isValidLatLng } from './haversine.ts';

/**
 * Deterministic GPS fix pipeline (spec §7.5). Pure: the same fixes and config always produce the same
 * summary, on the phone and (later) on the server. It never invents a point, never interpolates an
 * unobserved route, and never connects across a pause, interruption or suspected jump.
 *
 * ALL THRESHOLDS ARE ENGINEERING HYPOTHESES (versioned in `TrackingConfig`), not validated values.
 * They must be calibrated against real-device field walks before any accuracy claim is made.
 */

export interface Fix {
  readonly id: string;
  readonly latitude: number;
  readonly longitude: number;
  /** Capture time reported with the fix (ms since epoch). Used for all route metrics. */
  readonly timestampMs: number;
  /** Horizontal accuracy radius in metres, or null if the OS did not provide one. */
  readonly accuracyM: number | null;
}

export interface TrackingConfig {
  /** Recorded on every session so results are reproducible and explainable. */
  readonly version: number;
  /** Fixes worse than this are excluded from distance. */
  readonly maxAccuracyM: number;
  /** Fixes between `goodAccuracyM` and `maxAccuracyM` count, but are labelled degraded. */
  readonly goodAccuracyM: number;
  /** Implied speed above this is treated as implausible for the recorded activity (not a universal rule). */
  readonly maxSpeedMps: number;
  /** A silence longer than this between accepted fixes is a gap (unless it is a rest, see below). */
  readonly gapMs: number;
  /**
   * If the position after a gap is within this many metres (plus the fixes' own uncertainty) of where
   * it was, the person rested; no callbacks are expected while stationary under a displacement filter,
   * so this is NOT an interruption.
   */
  readonly restRadiusM: number;
  /** Movement smaller than this (accuracy-aware) is treated as stationary jitter and not counted. */
  readonly minStepM: number;
}

export const DEFAULT_TRACKING_CONFIG: TrackingConfig = {
  version: 1,
  maxAccuracyM: 60,
  goodAccuracyM: 30,
  maxSpeedMps: 3.5,
  gapMs: 60_000,
  restRadiusM: 30,
  minStepM: 3,
};

export type RejectReason =
  | 'INVALID_COORDINATE'
  | 'INVALID_TIME'
  | 'DUPLICATE'
  | 'OUT_OF_ORDER'
  | 'LOW_ACCURACY'
  | 'IMPLAUSIBLE_SPEED';

export type SegmentBreakReason = 'START' | 'PAUSE' | 'INTERRUPTION' | 'GAP' | 'JUMP';

export type FixOutcome =
  | { readonly kind: 'accepted'; readonly quality: 'good' | 'degraded'; readonly addedM: number }
  | { readonly kind: 'rest'; readonly quality: 'good' | 'degraded' }
  | { readonly kind: 'segment-break'; readonly reason: SegmentBreakReason }
  | { readonly kind: 'rejected'; readonly reason: RejectReason };

export interface TrackingState {
  readonly configVersion: number;
  /** 1-based; increments at every break so points of different segments are never joined. */
  readonly segmentNo: number;
  readonly lastAccepted: Fix | null;
  /** Estimated GPS distance, metres, summed only within continuous segments. */
  readonly distanceM: number;
  /** Time between consecutive accepted fixes inside a segment, with no gap. Unknown time is excluded. */
  readonly activeMs: number;
  readonly acceptedCount: number;
  readonly degradedCount: number;
  readonly rejectedCount: number;
  readonly breaks: readonly { readonly segmentNo: number; readonly reason: SegmentBreakReason }[];
  /** Ids already seen, to drop duplicate callback data. */
  readonly seenIds: ReadonlySet<string>;
  /** True once any accepted fix was degraded or a gap/jump occurred: the summary is an estimate. */
  readonly uncertain: boolean;
}

export function initialTrackingState(
  config: TrackingConfig = DEFAULT_TRACKING_CONFIG,
): TrackingState {
  return {
    configVersion: config.version,
    segmentNo: 1,
    lastAccepted: null,
    distanceM: 0,
    activeMs: 0,
    acceptedCount: 0,
    degradedCount: 0,
    rejectedCount: 0,
    breaks: [{ segmentNo: 1, reason: 'START' }],
    seenIds: new Set(),
    uncertain: false,
  };
}

/**
 * Begin a new segment (manual pause/resume, permission loss, task restart). The next accepted fix
 * starts the new segment and contributes no distance relative to the previous one.
 */
export function breakSegment(
  state: TrackingState,
  reason: Exclude<SegmentBreakReason, 'START'>,
): TrackingState {
  const segmentNo = state.segmentNo + 1;
  return {
    ...state,
    segmentNo,
    lastAccepted: null,
    breaks: [...state.breaks, { segmentNo, reason }],
    uncertain: state.uncertain || reason !== 'PAUSE',
  };
}

function reject(
  state: TrackingState,
  reason: RejectReason,
  id: string,
): [TrackingState, FixOutcome] {
  const seenIds = new Set(state.seenIds).add(id);
  return [
    { ...state, rejectedCount: state.rejectedCount + 1, seenIds },
    { kind: 'rejected', reason },
  ];
}

/** Process one fix. Fixes must be offered in the order received; late/out-of-order ones are rejected. */
export function applyFix(
  state: TrackingState,
  fix: Fix,
  config: TrackingConfig = DEFAULT_TRACKING_CONFIG,
): [TrackingState, FixOutcome] {
  if (state.seenIds.has(fix.id)) {
    // A duplicate delivery changes nothing at all (not even counters).
    return [state, { kind: 'rejected', reason: 'DUPLICATE' }];
  }
  if (!isValidLatLng(fix)) return reject(state, 'INVALID_COORDINATE', fix.id);
  if (!Number.isFinite(fix.timestampMs) || fix.timestampMs <= 0) {
    return reject(state, 'INVALID_TIME', fix.id);
  }
  const acc = fix.accuracyM;
  if (acc !== null && (!Number.isFinite(acc) || acc < 0))
    return reject(state, 'INVALID_COORDINATE', fix.id);
  if (acc === null || acc > config.maxAccuracyM) return reject(state, 'LOW_ACCURACY', fix.id);

  const prev = state.lastAccepted;
  if (prev && fix.timestampMs <= prev.timestampMs) return reject(state, 'OUT_OF_ORDER', fix.id);

  const quality = acc <= config.goodAccuracyM ? 'good' : 'degraded';
  const seenIds = new Set(state.seenIds).add(fix.id);
  const base: TrackingState = {
    ...state,
    seenIds,
    acceptedCount: state.acceptedCount + 1,
    degradedCount: state.degradedCount + (quality === 'degraded' ? 1 : 0),
    uncertain: state.uncertain || quality === 'degraded',
    lastAccepted: fix,
  };

  // First fix of a segment: nothing to measure against.
  if (!prev) return [base, { kind: 'accepted', quality, addedM: 0 }];

  const dtMs = fix.timestampMs - prev.timestampMs;
  const stepM = haversineMeters(prev, fix);
  const uncertaintyM = (prev.accuracyM ?? 0) + acc;

  if (dtMs > config.gapMs) {
    if (stepM <= config.restRadiusM + uncertaintyM) {
      // Stayed put through the silence: a rest. No distance, and unknown time is not counted as active.
      return [base, { kind: 'rest', quality }];
    }
    // Moved an unobserved distance: never draw or count a connecting line.
    const broken = breakSegmentInternal(base, state.segmentNo, 'GAP');
    return [broken, { kind: 'segment-break', reason: 'GAP' }];
  }

  const speed = stepM / (dtMs / 1000);
  if (speed > config.maxSpeedMps) {
    // Do not trust either side of an impossible jump: restart from this fix in a new segment.
    const broken = breakSegmentInternal(base, state.segmentNo, 'JUMP');
    return [broken, { kind: 'segment-break', reason: 'JUMP' }];
  }

  // Accuracy-aware jitter floor: standing still with a wandering fix must not add distance.
  const floor = Math.max(config.minStepM, 0.5 * Math.min(prev.accuracyM ?? 0, acc));
  if (stepM < floor) {
    return [
      { ...base, activeMs: state.activeMs + dtMs },
      { kind: 'rest', quality },
    ];
  }

  return [
    { ...base, distanceM: state.distanceM + stepM, activeMs: state.activeMs + dtMs },
    { kind: 'accepted', quality, addedM: stepM },
  ];
}

function breakSegmentInternal(
  base: TrackingState,
  previousSegmentNo: number,
  reason: 'GAP' | 'JUMP',
): TrackingState {
  const segmentNo = previousSegmentNo + 1;
  return {
    ...base,
    segmentNo,
    breaks: [...base.breaks, { segmentNo, reason }],
    uncertain: true,
    // the offending fix becomes the first point of the new segment (already stored in lastAccepted)
  };
}

/** Run a whole sequence (replay, backend recomputation). */
export function processFixes(
  fixes: readonly Fix[],
  config: TrackingConfig = DEFAULT_TRACKING_CONFIG,
): { state: TrackingState; outcomes: FixOutcome[] } {
  let state = initialTrackingState(config);
  const outcomes: FixOutcome[] = [];
  for (const fix of fixes) {
    const [next, outcome] = applyFix(state, fix, config);
    state = next;
    outcomes.push(outcome);
  }
  return { state, outcomes };
}
