import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterJourneys, totalDistanceM } from './history-filter.ts';

const j = (startedAt: string, source: 'gps' | 'manual', d = 1000) => ({ startedAt, source, d });
const now = new Date(2026, 10, 15, 12, 0, 0); // 15 Nov 2026, local
const all = [
  j(new Date(2026, 10, 10, 9).toISOString(), 'gps', 5000),
  j(new Date(2026, 10, 2, 9).toISOString(), 'manual', 2000),
  j(new Date(2026, 2, 5, 9).toISOString(), 'gps', 7000),
  j(new Date(2025, 10, 10, 9).toISOString(), 'gps', 9000),
  j('not a date', 'gps', 1),
];

test('source and period filters combine and do not change the input', () => {
  assert.equal(filterJourneys(all, 'all', 'all', now).length, 5);
  assert.equal(filterJourneys(all, 'gps', 'all', now).length, 4);
  assert.equal(filterJourneys(all, 'manual', 'all', now).length, 1);
  assert.equal(filterJourneys(all, 'all', 'month', now).length, 2);
  assert.equal(filterJourneys(all, 'all', 'year', now).length, 3);
  assert.equal(filterJourneys(all, 'gps', 'month', now).length, 1);
  assert.equal(all.length, 5);
});

test('a journey with an unreadable date is hidden by period filters, not guessed', () => {
  assert.equal(filterJourneys(all, 'all', 'year', now).some((x) => x.startedAt === 'not a date'), false);
});

test('the total is summed from the journeys shown and ignores negative values', () => {
  const shown = filterJourneys(all, 'all', 'month', now);
  assert.equal(totalDistanceM(shown, (x) => x.d), 7000);
  assert.equal(totalDistanceM([{ d: -5 }, { d: 10 }], (x) => x.d), 10);
});
