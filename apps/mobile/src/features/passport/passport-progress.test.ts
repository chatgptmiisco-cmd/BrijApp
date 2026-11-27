import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeProgress } from './passport-progress.ts';

const places = [
  { id: 'a', region: 'Vrindavan' },
  { id: 'b', region: 'Vrindavan' },
  { id: 'c', region: 'Govardhan' },
];

test('no visits: nothing is collected and nothing is invented', () => {
  const p = computeProgress(places, []);
  assert.equal(p.placesVisited, 0);
  assert.equal(p.placesTotal, 3);
  assert.equal(p.collectionsComplete, 0);
  assert.equal(p.totalVisits, 0);
});

test('visiting a place again does not add a stamp or move a collection', () => {
  const p = computeProgress(places, [
    { placeId: 'a', visitedOn: '2026-11-20' },
    { placeId: 'a', visitedOn: '2026-11-25' },
  ]);
  assert.equal(p.placesVisited, 1);
  assert.equal(p.totalVisits, 2, 'both visits are still part of the history');
  assert.equal(p.collections.find((c) => c.region === 'Vrindavan')?.visited, 1);
  assert.equal(p.firstVisit.get('a'), '2026-11-20', 'the stamp carries the first visit date');
});

test('a collection is complete only when every place in it is visited', () => {
  const p = computeProgress(places, [
    { placeId: 'a', visitedOn: '2026-11-20' },
    { placeId: 'b', visitedOn: '2026-11-21' },
  ]);
  assert.equal(p.collectionsComplete, 1);
  assert.equal(p.collections.find((c) => c.region === 'Vrindavan')?.fraction, 1);
  assert.equal(p.collections.find((c) => c.region === 'Govardhan')?.complete, false);
});

test('free-text visits and visits to places that no longer exist do not count toward collections', () => {
  const p = computeProgress(places, [
    { placeId: null, visitedOn: '2026-11-20' },
    { placeId: 'deleted-place', visitedOn: '2026-11-21' },
  ]);
  assert.equal(p.placesVisited, 0);
  assert.equal(p.totalVisits, 2);
});
