import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ago, compact, rupees, title, trend } from './format.ts';

test('compact uses Indian units', () => {
  assert.equal(compact(999), '999');
  assert.equal(compact(1200), '1.2K');
  assert.equal(compact(250000), '2.5L');
  assert.equal(compact(30000000), '3Cr');
});
test('rupees converts paise', () => assert.equal(rupees(12550), '₹125.5'));
test('ago words', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  assert.equal(ago('2026-12-20T11:59:50Z', now), 'just now');
  assert.equal(ago('2026-12-20T11:30:00Z', now), '30 min ago');
  assert.equal(ago('2026-12-20T07:00:00Z', now), '5 h ago');
  assert.equal(ago(null, now), 'never');
});
test('title', () => assert.equal(title('PROCESSING_VOCALS'), 'Processing vocals'));
test('trend compares the last week with the week before', () => {
  assert.equal(trend([1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2]), 100);
  assert.equal(trend([1, 2, 3]), null);
  assert.equal(trend(new Array(14).fill(0)), 0);
});
