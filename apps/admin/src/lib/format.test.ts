import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCsv } from './csv.ts';
import { ago, bytes, change, compact, duration, pct, rupees, title, trend } from './format.ts';
import { presetRange, rangeDays } from './range.ts';

test('compact uses Indian units', () => {
  assert.equal(compact(999), '999');
  assert.equal(compact(1200), '1.2K');
  assert.equal(compact(250000), '2.5L');
  assert.equal(compact(30000000), '3Cr');
});
test('rupees, bytes, duration', () => {
  assert.equal(rupees(12550), '₹125.5');
  assert.equal(bytes(2047427), '2.0 MB');
  assert.equal(duration(3725), '1h 2m');
  assert.equal(duration(null), '-');
});
test('ago words', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  assert.equal(ago('2026-12-20T11:59:50Z', now), 'just now');
  assert.equal(ago('2026-12-20T07:00:00Z', now), '5 h ago');
  assert.equal(ago(null, now), 'never');
});
test('change never shows a missing comparison as zero', () => {
  assert.equal(change(110, 100), 10);
  assert.equal(change(5, 0), null);
  assert.equal(change(0, 0), 0);
  assert.equal(change(null, 5), null);
  assert.equal(change(5, null), null);
});
test('trend and pct', () => {
  assert.equal(trend([1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2]), 100);
  assert.equal(trend([1, 2, 3]), null);
  assert.equal(pct(1, 3), 33.3);
  assert.equal(pct(1, 0), null);
});
test('title', () => assert.equal(title('PROCESSING_VOCALS'), 'Processing vocals'));
test('ranges', () => {
  const r = presetRange('7d', new Date('2026-12-20T10:00:00'));
  assert.equal(r.to, '2026-12-20');
  assert.equal(r.from, '2026-12-14');
  assert.equal(rangeDays(r), 7);
});
test('csv escapes quotes and blocks formula injection', () => {
  const out = toCsv([{ a: 'x,"y"', b: '=SUM(A1)', c: null }]);
  assert.equal(out, 'a,b,c\r\n"x,""y""",\'=SUM(A1),');
});
