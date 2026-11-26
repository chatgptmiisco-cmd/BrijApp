import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDuration, formatKm, parseKm, parseManualDate, signalQuality } from './format.ts';

test('distance shows one decimal and never rounds a real distance down to zero', () => {
  assert.equal(formatKm(20800, 'en-IN'), '20.8');
  assert.equal(formatKm(0, 'en-IN'), '0.0');
  assert.equal(formatKm(12, 'en-IN'), '0.1');
  assert.equal(formatKm(-5, 'en-IN'), '0.0');
});

test('duration formats as m:ss or h:mm:ss', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65_000), '1:05');
  assert.equal(formatDuration(3_725_000), '1:02:05');
  assert.equal(formatDuration(-1000), '0:00');
});

test('signal quality reflects freshness and accuracy', () => {
  assert.equal(signalQuality({ lastFixAgeMs: null, lastAccuracyM: null }), 'none');
  assert.equal(signalQuality({ lastFixAgeMs: 5000, lastAccuracyM: 10 }), 'good');
  assert.equal(signalQuality({ lastFixAgeMs: 5000, lastAccuracyM: 45 }), 'degraded');
  assert.equal(
    signalQuality({ lastFixAgeMs: 90_000, lastAccuracyM: 5 }),
    'none',
    'a stale fix is not a good signal',
  );
});

test('manual dates: valid past dates pass; impossible, future and ancient ones are rejected', () => {
  const today = '2026-11-26';
  assert.equal(parseManualDate('1', '3', '2019', today), '2019-03-01');
  assert.equal(parseManualDate('29', '2', '2028', today), null, 'future');
  assert.equal(parseManualDate('29', '2', '2024', today), '2024-02-29', 'leap day');
  assert.equal(parseManualDate('29', '2', '2025', today), null, 'not a leap year');
  assert.equal(parseManualDate('31', '4', '2020', today), null);
  assert.equal(parseManualDate('26', '11', '2026', today), '2026-11-26', 'today is allowed');
  assert.equal(parseManualDate('27', '11', '2026', today), null, 'tomorrow');
  assert.equal(parseManualDate('1', '1', '1800', today), null);
  assert.equal(parseManualDate('', '1', '2020', today), null);
  assert.equal(parseManualDate('a', '1', '2020', today), null);
});

test('manual distance accepts decimals with a dot or comma and enforces bounds', () => {
  assert.equal(parseKm('21'), 21);
  assert.equal(parseKm('20.8'), 20.8);
  assert.equal(parseKm('20,8'), 20.8);
  assert.equal(parseKm('0'), null);
  assert.equal(parseKm('-3'), null);
  assert.equal(parseKm('1001'), null);
  assert.equal(parseKm('abc'), null);
  assert.equal(parseKm(''), null);
});
