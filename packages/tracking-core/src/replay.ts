import type { Fix } from './pipeline.ts';

/**
 * Seeded synthetic walk generator for tests and the development location-replay harness. All
 * coordinates are SYNTHETIC (an arbitrary open-field location) — never real pilgrim data and never
 * a surveyed route.
 */

/** Small, fast, deterministic PRNG (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const METRES_PER_DEG_LAT = 111_195;

export interface WalkOptions {
  seed: number;
  /** Total straight-line distance walked due north, metres. */
  distanceM: number;
  speedMps?: number;
  /** One fix every this many seconds. */
  intervalS?: number;
  /** Std-dev-like horizontal noise applied to each fix, metres (uniform in ±noiseM). */
  noiseM?: number;
  /** Accuracy value reported with each fix. */
  accuracyM?: number;
  startMs?: number;
  start?: { latitude: number; longitude: number };
}

/** A straight north-bound walk with uniform position noise. Truth distance = `distanceM`. */
export function generateWalk(options: WalkOptions): Fix[] {
  const {
    seed,
    distanceM,
    speedMps = 1.3,
    intervalS = 5,
    noiseM = 4,
    accuracyM = 10,
    startMs = Date.UTC(2026, 10, 26, 0, 0, 0),
    start = { latitude: 20.0, longitude: 70.0 },
  } = options;
  const rand = seededRandom(seed);
  const mPerDegLon = METRES_PER_DEG_LAT * Math.cos((start.latitude * Math.PI) / 180);
  const fixes: Fix[] = [];
  const steps = Math.floor(distanceM / (speedMps * intervalS));
  for (let i = 0; i <= steps; i++) {
    const along = i * speedMps * intervalS;
    const northM = along + (rand() * 2 - 1) * noiseM;
    const eastM = (rand() * 2 - 1) * noiseM;
    fixes.push({
      id: `walk-${seed}-${i}`,
      latitude: start.latitude + northM / METRES_PER_DEG_LAT,
      longitude: start.longitude + eastM / mPerDegLon,
      timestampMs: startMs + i * intervalS * 1000,
      accuracyM,
    });
  }
  return fixes;
}
