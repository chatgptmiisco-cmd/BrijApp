import assert from 'node:assert/strict';
import test from 'node:test';
import { shortUpdateId, shouldCheck } from './update-logic.ts';

test('shouldCheck: first time, too soon, and after the gap', () => {
  assert.equal(shouldCheck(null, 1000, 600_000), true);
  assert.equal(shouldCheck(1000, 2000, 600_000), false);
  assert.equal(shouldCheck(1000, 601_000, 600_000), true);
});

test('shortUpdateId keeps eight characters without dashes, and null stays null', () => {
  assert.equal(shortUpdateId('0194f2a1-7c3b-4d2e-9a10-abcdef123456'), '0194f2a1');
  assert.equal(shortUpdateId(null), null);
});
