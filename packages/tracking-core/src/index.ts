/**
 * Deterministic GPS geometry shared by the mobile app and (later) backend recomputation.
 * Thresholds in `DEFAULT_TRACKING_CONFIG` are hypotheses to be calibrated on real-device walks.
 */
export { haversineMeters, isValidLatLng, type LatLng } from './haversine.ts';
export {
  applyFix,
  breakSegment,
  DEFAULT_TRACKING_CONFIG,
  initialTrackingState,
  processFixes,
  type Fix,
  type FixOutcome,
  type RejectReason,
  type SegmentBreakReason,
  type TrackingConfig,
  type TrackingState,
} from './pipeline.ts';
export { generateWalk, seededRandom, type WalkOptions } from './replay.ts';
export { parseSnapshot, restoreState, snapshotOf, type TrackingSnapshot } from './snapshot.ts';
