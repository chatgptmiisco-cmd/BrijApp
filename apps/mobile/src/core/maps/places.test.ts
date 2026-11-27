import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getApprovedPlaces, isShowable, placeName, placesToGeoJSON, type SacredPlace } from './places.ts';

const base: SacredPlace = {
  id: 'p1',
  latitude: 27.5,
  longitude: 77.4,
  names: { en: 'Test place', hi: 'परीक्षण' },
  category: 'temple',
  status: 'published',
  review: { reviewedBy: 'reviewer', reviewedAt: '2026-11-27' },
};

test('only published, reviewed places with valid coordinates are shown', () => {
  assert.equal(isShowable(base), true);
  assert.equal(isShowable({ ...base, status: 'draft' }), false);
  assert.equal(isShowable({ ...base, status: 'in_review' }), false);
  assert.equal(isShowable({ ...base, review: null }), false);
  assert.equal(isShowable({ ...base, latitude: 95 }), false);
});

test('GeoJSON uses [lon, lat], localised names with English fallback', () => {
  const fc = placesToGeoJSON([base, { ...base, id: 'p2', status: 'draft' }], 'gu');
  assert.equal(fc.features.length, 1);
  assert.deepEqual((fc.features[0]!.geometry as GeoJSON.Point).coordinates, [77.4, 27.5]);
  assert.equal(fc.features[0]!.properties?.name, 'Test place');
  assert.equal(placeName(base, 'hi'), 'परीक्षण');
});

test('no places are invented: the catalogue is empty until reviewed content exists', () => {
  assert.equal(getApprovedPlaces().length, 0);
});
