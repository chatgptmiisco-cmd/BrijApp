import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyFix,
  breakSegment,
  DEFAULT_TRACKING_CONFIG,
  initialTrackingState,
  processFixes,
  type Fix,
} from './pipeline.ts';
import { generateWalk } from './replay.ts';

const T0 = Date.UTC(2026, 10, 26, 0, 0, 0);
const M = 111_195; // metres per degree latitude (approx.)

const fix = (
  id: string,
  northM: number,
  tSec: number,
  accuracyM: number | null = 10,
  eastM = 0,
): Fix => ({
  id,
  latitude: 20 + northM / M,
  longitude: 70 + eastM / (M * Math.cos((20 * Math.PI) / 180)),
  timestampMs: T0 + tSec * 1000,
  accuracyM,
});

test('a clean straight walk measures the true distance closely', () => {
  const fixes = [0, 1, 2, 3, 4].map((i) => fix(`f${i}`, i * 20, i * 15));
  const { state } = processFixes(fixes);
  assert.ok(Math.abs(state.distanceM - 80) < 0.5, `got ${state.distanceM}`);
  assert.equal(state.segmentNo, 1);
  assert.equal(state.uncertain, false);
});

test('synthetic 2 km walk with noise stays within the 5% pilot target (hypothesis check, not field proof)', () => {
  const errors: number[] = [];
  for (let seed = 1; seed <= 20; seed++) {
    const { state } = processFixes(
      generateWalk({ seed, distanceM: 2000, noiseM: 3, intervalS: 5 }),
    );
    errors.push(Math.abs(state.distanceM - 2000) / 2000);
  }
  errors.sort((a, b) => a - b);
  // Noise inflates path length slightly; jitter floor + accuracy-aware filtering must keep it bounded.
  assert.ok((errors[Math.floor(errors.length / 2)] ?? 1) < 0.05, `median error ${errors[10]}`);
  assert.ok((errors[18] ?? 1) < 0.1, `p90 error ${errors[18]}`);
});

test('the pipeline is deterministic', () => {
  const walk = generateWalk({ seed: 7, distanceM: 800 });
  const a = processFixes(walk).state;
  const b = processFixes(walk).state;
  assert.equal(a.distanceM, b.distanceM);
  assert.equal(a.activeMs, b.activeMs);
  assert.deepEqual(a.breaks, b.breaks);
});

test('standing still with a wandering fix adds no distance (stationary jitter)', () => {
  const fixes = Array.from({ length: 360 }, (_, i) =>
    fix(`s${i}`, Math.sin(i) * 3, i * 5, 12, Math.cos(i * 1.7) * 3),
  );
  const { state } = processFixes(fixes);
  assert.ok(state.distanceM < 20, `false distance ${state.distanceM}`);
});

test('invalid coordinates, bad time and bad accuracy are rejected, never measured', () => {
  const cases: [string, Fix, string][] = [
    ['bad lat', { ...fix('a', 0, 0), latitude: 95 }, 'INVALID_COORDINATE'],
    ['NaN lon', { ...fix('b', 0, 1), longitude: Number.NaN }, 'INVALID_COORDINATE'],
    ['zero time', { ...fix('c', 0, 2), timestampMs: 0 }, 'INVALID_TIME'],
    ['no accuracy', fix('d', 0, 3, null), 'LOW_ACCURACY'],
    ['too inaccurate', fix('e', 0, 4, 200), 'LOW_ACCURACY'],
    ['negative accuracy', fix('f', 0, 5, -1), 'INVALID_COORDINATE'],
  ];
  for (const [label, f, reason] of cases) {
    const [s, outcome] = applyFix(initialTrackingState(), f);
    assert.deepEqual(outcome, { kind: 'rejected', reason }, label);
    assert.equal(s.acceptedCount, 0, label);
  }
});

test('duplicates change nothing; out-of-order and clock-backwards fixes are rejected', () => {
  let [s] = applyFix(initialTrackingState(), fix('a', 0, 10));
  [s] = applyFix(s, fix('b', 10, 20));
  const before = s;
  const [dup, dupOutcome] = applyFix(s, fix('b', 10, 20));
  assert.deepEqual(dupOutcome, { kind: 'rejected', reason: 'DUPLICATE' });
  assert.equal(dup, before);

  const [, late] = applyFix(s, fix('c', 20, 15));
  assert.deepEqual(late, { kind: 'rejected', reason: 'OUT_OF_ORDER' });
  const [, backwards] = applyFix(s, fix('d', 20, 5));
  assert.deepEqual(backwards, { kind: 'rejected', reason: 'OUT_OF_ORDER' });
  const [, sameTime] = applyFix(s, fix('e', 20, 20));
  assert.deepEqual(
    sameTime,
    { kind: 'rejected', reason: 'OUT_OF_ORDER' },
    'no zero/negative-time distance',
  );
});

test('an implausible speed jump starts a new segment and adds no distance', () => {
  const { state, outcomes } = processFixes([
    fix('a', 0, 0),
    fix('b', 6, 5),
    fix('c', 5000, 10), // 5 km in 5 s
    fix('d', 5006, 15),
  ]);
  assert.deepEqual(outcomes[2], { kind: 'segment-break', reason: 'JUMP' });
  assert.equal(state.segmentNo, 2);
  assert.ok(state.distanceM < 15, `got ${state.distanceM}`);
  assert.equal(state.uncertain, true);
});

test('a long silence while moving is a GAP: no connecting distance', () => {
  const { state, outcomes } = processFixes([
    fix('a', 0, 0),
    fix('b', 7, 5),
    fix('c', 700, 600), // 10 minutes later, 700 m away
  ]);
  assert.deepEqual(outcomes[2], { kind: 'segment-break', reason: 'GAP' });
  assert.ok(state.distanceM < 10, `got ${state.distanceM}`);
  assert.equal(state.segmentNo, 2);
});

test('a long silence while staying put is a REST, not an interruption (displacement-filter case)', () => {
  const { state, outcomes } = processFixes([
    fix('a', 0, 0),
    fix('b', 7, 5),
    fix('c', 9, 305), // rested 5 minutes, same place
    fix('d', 30, 320),
  ]);
  assert.deepEqual(outcomes[2], { kind: 'rest', quality: 'good' });
  assert.equal(state.segmentNo, 1, 'resting must not break the segment');
  assert.ok(state.activeMs < 40_000, 'unknown resting time is not counted as active');
  assert.ok(state.distanceM > 25, 'walking resumed and is counted');
});

test('manual pause/resume never draws a line between the two sides', () => {
  let [s] = applyFix(initialTrackingState(), fix('a', 0, 0));
  [s] = applyFix(s, fix('b', 10, 8));
  const distBeforePause = s.distanceM;
  s = breakSegment(s, 'PAUSE');
  // user walks 500 m while paused, then resumes
  const [after, outcome] = applyFix(s, fix('c', 500, 1800));
  assert.deepEqual(outcome, { kind: 'accepted', quality: 'good', addedM: 0 });
  assert.equal(after.distanceM, distBeforePause);
  assert.equal(after.segmentNo, 2);
  assert.equal(after.uncertain, false, 'a deliberate pause is not an uncertainty');
});

test('an interruption marks the recording uncertain', () => {
  const s = breakSegment(initialTrackingState(), 'INTERRUPTION');
  assert.equal(s.uncertain, true);
  assert.deepEqual(s.breaks.at(-1), { segmentNo: 2, reason: 'INTERRUPTION' });
});

test('degraded fixes still count but make the summary an estimate', () => {
  const { state, outcomes } = processFixes([fix('a', 0, 0, 45), fix('b', 25, 20, 45)]);
  assert.deepEqual(outcomes[1], {
    kind: 'accepted',
    quality: 'degraded',
    addedM: outcomes[1]?.kind === 'accepted' ? outcomes[1].addedM : 0,
  });
  assert.equal(state.degradedCount, 2);
  assert.equal(state.uncertain, true);
});

test('configuration is versioned and recorded in the state', () => {
  assert.equal(initialTrackingState().configVersion, DEFAULT_TRACKING_CONFIG.version);
  const custom = { ...DEFAULT_TRACKING_CONFIG, version: 9, maxSpeedMps: 8 };
  assert.equal(initialTrackingState(custom).configVersion, 9);
  // a cyclist-capable configuration accepts speeds the walking default would flag
  const bike = processFixes([fix('a', 0, 0), fix('b', 30, 5)], custom).outcomes[1];
  assert.equal(bike?.kind, 'accepted');
  const walkingOnly = processFixes([fix('a', 0, 0), fix('b', 30, 5)]).outcomes[1];
  assert.equal(walkingOnly?.kind, 'segment-break');
});
