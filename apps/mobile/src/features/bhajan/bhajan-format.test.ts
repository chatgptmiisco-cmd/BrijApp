import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDuration, levelFraction, qualityHint } from './bhajan-format.ts';

test('formatDuration', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(83000), '1:23');
  assert.equal(formatDuration(-5), '0:00');
});
test('levelFraction clamps', () => {
  assert.equal(levelFraction(undefined), 0);
  assert.equal(levelFraction(-160), 0);
  assert.equal(levelFraction(0), 1);
  assert.equal(levelFraction(-30), 0.5);
});
test('qualityHint', () => {
  assert.equal(qualityHint(null, null), 'unknown');
  assert.equal(qualityHint(-30, -0.5), 'loud');
  assert.equal(qualityHint(-55, -20), 'quiet');
  assert.equal(qualityHint(-25, -8), 'good');
});
