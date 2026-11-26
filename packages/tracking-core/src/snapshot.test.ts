import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_TRACKING_CONFIG, processFixes } from './pipeline.ts';
import { generateWalk } from './replay.ts';
import { parseSnapshot, restoreState, snapshotOf } from './snapshot.ts';
import { applyFix } from './pipeline.ts';

test('a process killed mid-walk resumes to the SAME result as an uninterrupted run (GPS-T04)', () => {
  const walk = generateWalk({ seed: 11, distanceM: 1500 });
  const whole = processFixes(walk).state;

  // run the first half, "crash", restore from the persisted snapshot, run the second half
  const cut = Math.floor(walk.length / 2);
  const firstHalf = processFixes(walk.slice(0, cut)).state;
  const persisted = JSON.stringify(snapshotOf(firstHalf));
  const restored = restoreState(parseSnapshot(persisted)!);
  let state = restored;
  for (const fix of walk.slice(cut)) [state] = applyFix(state, fix);

  assert.ok(
    Math.abs(state.distanceM - whole.distanceM) < 1e-6,
    `${state.distanceM} vs ${whole.distanceM}`,
  );
  assert.equal(state.activeMs, whole.activeMs);
  assert.equal(state.acceptedCount, whole.acceptedCount);
  assert.equal(state.segmentNo, whole.segmentNo);
});

test('snapshot survives a JSON round trip and rejects a different config version', () => {
  const state = processFixes(generateWalk({ seed: 3, distanceM: 300 })).state;
  const snap = parseSnapshot(JSON.stringify(snapshotOf(state)));
  assert.ok(snap);
  assert.throws(() => restoreState(snap, { ...DEFAULT_TRACKING_CONFIG, version: 99 }), RangeError);
});

test('corrupt or hostile persisted snapshots are rejected, never trusted', () => {
  for (const bad of [
    '',
    'null',
    '[]',
    '{"configVersion":1}',
    JSON.stringify({ ...snapshotOf(processFixes([]).state), distanceM: -5 }),
    JSON.stringify({ ...snapshotOf(processFixes([]).state), uncertain: 'yes' }),
    JSON.stringify({ ...snapshotOf(processFixes([]).state), distanceM: Number.NaN }),
    JSON.stringify({ ...snapshotOf(processFixes([]).state), lastAccepted: { id: 5 } }),
  ]) {
    assert.equal(parseSnapshot(bad), null, bad);
  }
});
