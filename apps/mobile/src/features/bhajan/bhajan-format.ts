/** 83000 ms -> "1:23". */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** Recorder metering (dBFS, about -160..0) to 0..1 for drawing a level bar. */
export function levelFraction(db: number | undefined): number {
  if (db === undefined || !Number.isFinite(db)) return 0;
  return Math.min(1, Math.max(0, (db + 60) / 60));
}

export type QualityHint = 'quiet' | 'good' | 'loud' | 'unknown';

/** A simple, honest reading from real metering: too quiet on average, or clipping near 0 dB. */
export function qualityHint(avgDb: number | null, peakDb: number | null): QualityHint {
  if (avgDb === null || peakDb === null) return 'unknown';
  if (peakDb > -1.5) return 'loud';
  if (avgDb < -45) return 'quiet';
  return 'good';
}

export const MAX_RECORDING_MS = 3 * 60 * 1000;
export const MIN_RECORDING_MS = 3000;
export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;
