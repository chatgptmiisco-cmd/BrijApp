import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boundsOf, buildRouteFeatures, isValidLngLat, routeBounds } from './route-geometry.ts';

const p = (lat: number, lon: number) => ({ lat, lon });

test('coordinates are validated and GeoJSON order is [lon, lat]', () => {
  assert.equal(isValidLngLat(77.4, 27.5), true);
  assert.equal(isValidLngLat(27.5, 91), false);
  assert.equal(isValidLngLat(Number.NaN, 0), false);
  const f = buildRouteFeatures({ segments: [[p(27.5, 77.4), p(27.6, 77.5)]], pointCount: 2 });
  assert.deepEqual(f.line?.geometry.coordinates[0]?.[0], [77.4, 27.5]);
  assert.deepEqual(f.start, [77.4, 27.5]);
  assert.deepEqual(f.end, [77.5, 27.6]);
});

test('segments stay separate: a pause or gap is never joined by a line', () => {
  const f = buildRouteFeatures({
    segments: [[p(27.5, 77.4), p(27.501, 77.4)], [p(27.51, 77.41), p(27.511, 77.41)]],
    pointCount: 4,
  });
  assert.equal(f.line?.geometry.coordinates.length, 2);
});

test('a single point or empty journey draws no line and invents nothing', () => {
  const one = buildRouteFeatures({ segments: [[p(27.5, 77.4)]], pointCount: 1 });
  assert.equal(one.line, null);
  assert.deepEqual(one.start, one.end);
  const none = buildRouteFeatures({ segments: [], pointCount: 0 });
  assert.equal(none.line, null);
  assert.equal(none.start, null);
  assert.equal(routeBounds(none), null);
});

test('invalid points are dropped, not drawn', () => {
  const f = buildRouteFeatures({ segments: [[p(27.5, 77.4), p(200, 77.4), p(27.6, 77.5)]], pointCount: 3 });
  assert.equal(f.line?.geometry.coordinates[0]?.length, 2);
});

test('bounds cover the route and never shrink below a minimum extent', () => {
  const b = boundsOf([[77.4, 27.5], [77.5, 27.6]])!;
  assert.deepEqual(b, [[77.4, 27.5], [77.5, 27.6]]);
  const tiny = boundsOf([[77.4, 27.5]])!;
  assert.ok(tiny[1][0] - tiny[0][0] >= 0.00025 - 1e-12);
  assert.equal(boundsOf([]), null);
});
