import {
  DEFAULT_TRACKING_CONFIG,
  initialTrackingState,
  type Fix,
  type TrackingConfig,
  type TrackingState,
} from './pipeline.ts';

/**
 * Compact, JSON-safe summary of a TrackingState, persisted with the session row in the SAME
 * transaction as the points it summarises. If the OS kills the process, the next batch (possibly
 * delivered to a brand-new JS runtime) restores from this and continues; nothing is kept only in
 * memory. `seenIds` is intentionally not persisted — duplicate points are caught by the database's
 * unique point id instead.
 */
export interface TrackingSnapshot {
  readonly configVersion: number;
  readonly segmentNo: number;
  readonly lastAccepted: Fix | null;
  readonly distanceM: number;
  readonly activeMs: number;
  readonly acceptedCount: number;
  readonly degradedCount: number;
  readonly rejectedCount: number;
  readonly uncertain: boolean;
}

export function snapshotOf(state: TrackingState): TrackingSnapshot {
  return {
    configVersion: state.configVersion,
    segmentNo: state.segmentNo,
    lastAccepted: state.lastAccepted,
    distanceM: state.distanceM,
    activeMs: state.activeMs,
    acceptedCount: state.acceptedCount,
    degradedCount: state.degradedCount,
    rejectedCount: state.rejectedCount,
    uncertain: state.uncertain,
  };
}

/** Rebuild a state from a snapshot. Rejects snapshots made with a different algorithm config version. */
export function restoreState(
  snapshot: TrackingSnapshot,
  config: TrackingConfig = DEFAULT_TRACKING_CONFIG,
): TrackingState {
  if (snapshot.configVersion !== config.version) {
    throw new RangeError(
      `Snapshot was recorded with config v${snapshot.configVersion}, not v${config.version}`,
    );
  }
  return {
    ...initialTrackingState(config),
    segmentNo: snapshot.segmentNo,
    lastAccepted: snapshot.lastAccepted,
    distanceM: snapshot.distanceM,
    activeMs: snapshot.activeMs,
    acceptedCount: snapshot.acceptedCount,
    degradedCount: snapshot.degradedCount,
    rejectedCount: snapshot.rejectedCount,
    uncertain: snapshot.uncertain,
    breaks: [],
  };
}

/** Defensive parse of a persisted snapshot (it is data from disk, not trusted). */
export function parseSnapshot(json: string): TrackingSnapshot | null {
  try {
    const v = JSON.parse(json) as Partial<TrackingSnapshot> | null;
    if (!v || typeof v !== 'object') return null;
    const nums = [
      'configVersion',
      'segmentNo',
      'distanceM',
      'activeMs',
      'acceptedCount',
      'degradedCount',
      'rejectedCount',
    ] as const;
    for (const k of nums) {
      if (typeof v[k] !== 'number' || !Number.isFinite(v[k]) || (v[k] as number) < 0) return null;
    }
    if (typeof v.uncertain !== 'boolean') return null;
    const f = v.lastAccepted;
    if (f !== null && f !== undefined) {
      if (
        typeof f.id !== 'string' ||
        ![f.latitude, f.longitude, f.timestampMs].every(Number.isFinite)
      )
        return null;
    }
    return { ...(v as TrackingSnapshot), lastAccepted: f ?? null };
  } catch {
    return null;
  }
}
