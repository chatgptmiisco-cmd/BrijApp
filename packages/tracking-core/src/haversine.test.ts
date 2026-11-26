import assert from 'node:assert/strict';
import { test } from 'node:test';
import { haversineMeters, isValidLatLng } from './haversine.ts';

test('identical points are zero metres apart', () => {
  const p = { latitude: 27.0, longitude: 77.0 };
  assert.equal(haversineMeters(p, p), 0);
});

test('one degree of latitude is about 111.2 km', () => {
  const d = haversineMeters({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 });
  assert.ok(Math.abs(d - 111_195) < 50, `got ${d}`);
});

test('distance is symmetric', () => {
  const a = { latitude: 27.5, longitude: 77.45 };
  const b = { latitude: 27.51, longitude: 77.47 };
  assert.equal(haversineMeters(a, b), haversineMeters(b, a));
});

test('longitude spans shrink with latitude', () => {
  const eq = haversineMeters({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 });
  const north = haversineMeters({ latitude: 60, longitude: 0 }, { latitude: 60, longitude: 1 });
  assert.ok(Math.abs(north / eq - 0.5) < 0.01);
});

test('antipodal points stay finite (no NaN from asin domain error)', () => {
  const d = haversineMeters({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 180 });
  assert.ok(Number.isFinite(d));
  assert.ok(Math.abs(d - Math.PI * 6_371_008.8) < 1);
});

test('invalid coordinates are rejected, never measured', () => {
  const ok = { latitude: 27, longitude: 77 };
  for (const bad of [
    { latitude: 91, longitude: 0 },
    { latitude: 0, longitude: 181 },
    { latitude: Number.NaN, longitude: 0 },
    { latitude: 0, longitude: Number.POSITIVE_INFINITY },
  ]) {
    assert.equal(isValidLatLng(bad), false);
    assert.throws(() => haversineMeters(ok, bad), RangeError);
  }
});
