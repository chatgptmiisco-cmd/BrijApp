import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyFix } from './fix-freshness.ts';

const now = 1_000_000_000_000;

test('recent positions are fresh, older ones stale, very old or future ones are not shown', () => {
  assert.equal(classifyFix(now - 5_000, now), 'fresh');
  assert.equal(classifyFix(now - 10 * 60_000, now), 'stale');
  assert.equal(classifyFix(now - 7 * 3600_000, now), 'discard');
  assert.equal(classifyFix(now + 10 * 60_000, now), 'discard');
  assert.equal(classifyFix(Number.NaN, now), 'discard');
});
