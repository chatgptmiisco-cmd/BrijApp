import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoDone, autoShouldContinue, emptyRepetitions, onClipFinished, onTap } from './repetition-counter.ts';

test('a tap on an idle clip is a tap, and only the end of the clip is a completed repetition', () => {
  let s = onTap(emptyRepetitions(), false);
  assert.deepEqual(s, { taps: 1, completed: 0, restarted: 0 });
  s = onClipFinished(s);
  assert.deepEqual(s, { taps: 1, completed: 1, restarted: 0 });
});

test('rapid taps restart the clip: many taps, few completed repetitions', () => {
  let s = emptyRepetitions();
  s = onTap(s, false);
  for (let i = 0; i < 9; i++) s = onTap(s, true); // nine more taps cut the clip short
  s = onClipFinished(s); // only the last one plays to the end
  assert.deepEqual(s, { taps: 10, completed: 1, restarted: 9 });
});

test('automatic jaap stops exactly at the target, counted from finished clips', () => {
  let completed = 0;
  let starts = 0;
  do {
    starts++;
    completed++; // a didJustFinish
  } while (autoShouldContinue(completed, 11));
  assert.equal(completed, 11);
  assert.equal(starts, 11);
  assert.equal(autoDone(108, 108), true);
  assert.equal(autoDone(107, 108), false);
});

test('continuous mode never finishes by itself', () => {
  assert.equal(autoDone(1_000_000, null), false);
  assert.equal(autoShouldContinue(1_000_000, null), true);
});
