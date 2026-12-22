import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettings, parseSettings } from './bhajan-catalogue.ts';
import { tonicOfferFrom } from './tonic-choice.ts';

const report = (a: Record<string, unknown>) => JSON.stringify({ engine: 'bhajan-engine-0.1.0', analysis: a });
const unsure = {
  tonic_trusted: false, tonic_from_singer: false, preview_start_s: 3.2, preview_dur_s: 6,
  tonic_candidates: [{ pc: 2, name: 'D', hz: 146.8, score: 0.3 }, { pc: 7, name: 'G', hz: 196, score: 0.25 }, { pc: 9, name: 'A', hz: 220, score: 0.2 }],
};

test('an unsure key offers the engine candidates and the excerpt to play', () => {
  const o = tonicOfferFrom(report(unsure));
  assert.equal(o?.candidates.length, 3);
  assert.equal(o?.candidates[0]?.pc, 2);
  assert.equal(o?.startS, 3.2);
  assert.equal(o?.durS, 6);
});

test('a confident key never asks the person anything', () => {
  assert.equal(tonicOfferFrom(report({ ...unsure, tonic_trusted: true })), null);
});

test('a key the singer already chose is not asked about again', () => {
  assert.equal(tonicOfferFrom(report({ ...unsure, tonic_from_singer: true })), null);
});

test('fewer than two candidates, a missing excerpt or a broken report offer nothing', () => {
  assert.equal(tonicOfferFrom(report({ ...unsure, tonic_candidates: [unsure.tonic_candidates[0]] })), null);
  assert.equal(tonicOfferFrom(report({ ...unsure, preview_dur_s: 0.5 })), null);
  assert.equal(tonicOfferFrom(report({ ...unsure, tonic_candidates: 'x' })), null);
  assert.equal(tonicOfferFrom('not json'), null);
  assert.equal(tonicOfferFrom(null), null);
  assert.equal(tonicOfferFrom('{}'), null);
});

test('candidates with impossible values are dropped, never trusted', () => {
  const bad = [{ pc: 14, hz: 200, score: 0.3 }, { pc: 2, hz: 5, score: 0.3 }, { pc: 2, hz: 146.8, score: 0.3 }, { pc: 9, hz: 220, score: 0.2 }];
  const o = tonicOfferFrom(report({ ...unsure, tonic_candidates: bad }));
  assert.deepEqual(o?.candidates.map((c) => c.pc), [2, 9]);
});

test('the singer\'s choice and the keep-it-simple choice are saved with the recording and read back safely', () => {
  const s = { ...defaultSettings('braj'), tonicPc: 7 };
  assert.equal(parseSettings(JSON.stringify(s)).tonicPc, 7);
  assert.equal(parseSettings(JSON.stringify({ ...defaultSettings('braj'), tonicDismissed: true })).tonicDismissed, true);
  assert.equal(parseSettings(JSON.stringify(defaultSettings('braj'))).tonicPc, undefined, 'automatic by default');
  assert.equal(parseSettings(JSON.stringify({ ...defaultSettings('braj'), tonicPc: 99 })).tonicPc, undefined, 'out of range is ignored');
  assert.equal(parseSettings(JSON.stringify({ ...defaultSettings('braj'), tonicPc: 'x' })).tonicPc, undefined);
});
