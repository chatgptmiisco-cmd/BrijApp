import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BRIJ_TOWNS, townById } from './braj-towns.ts';
import { artKindFor, artPaletteFor, findTemple, nearbyPlaces, templeKey, townArt, townDistanceKm } from './place-art.ts';

test('the same name always gets the same picture', () => {
  assert.equal(artKindFor('Banke Bihari Temple'), artKindFor('Banke Bihari Temple'));
  assert.equal(artPaletteFor('Vrindavan'), artPaletteFor('vrindavan'));
  assert.equal(artKindFor('Kusum Sarovar'), 'kund');
  assert.equal(artKindFor('Vishram Ghat'), 'ghat');
  assert.equal(artKindFor('Govardhan Hill'), 'hill');
});

test('every town and every listed place has a picture', () => {
  for (const town of BRIJ_TOWNS) {
    assert.ok(townArt(town).kind);
    for (const temple of town.temples) assert.ok(artKindFor(temple.en));
  }
});

test('place keys are short, stable and unique across the list', () => {
  const keys = BRIJ_TOWNS.flatMap((town) => town.temples.map((x) => templeKey(town.id, x.en)));
  assert.equal(new Set(keys).size, keys.length);
  for (const key of keys) assert.ok(key.length <= 80);
  assert.equal(templeKey('Radha Kund', 'Radha Kund'), templeKey('Radha Kund', 'Radha Kund'));
});

test('a place is found again from its town and name', () => {
  const found = findTemple('Vrindavan', 'Banke Bihari Temple');
  assert.equal(found?.temple.en, 'Banke Bihari Temple');
  assert.equal(findTemple('Vrindavan', 'No such place'), null);
});

test('places near you come from other towns, nearest first, never from the town itself', () => {
  const places = nearbyPlaces('Govardhan');
  assert.ok(places.length > 0);
  assert.ok(places.every((p) => p.town.id !== 'Govardhan'));
  const kms = places.map((p) => p.km);
  assert.deepEqual([...kms].sort((a, b) => a - b), kms);
  assert.deepEqual(nearbyPlaces('NoSuchTown'), []);
});

test('town distance needs both centres', () => {
  const a = townById('Mathura');
  const b = townById('Vrindavan');
  assert.ok(a && b);
  const km = townDistanceKm(a, b);
  assert.ok(km !== null && km > 5 && km < 20);
  const nocentre = BRIJ_TOWNS.find((x) => !x.centre);
  if (nocentre) assert.equal(townDistanceKm(a, nocentre), null);
});

test('favourites: parse is forgiving and toggle adds then removes', async () => {
  const { parseFavourites, toggleFavourite } = await import('./favourites.ts');
  assert.deepEqual(parseFavourites(null), []);
  assert.deepEqual(parseFavourites('not json'), []);
  assert.deepEqual(parseFavourites('[1,"a",""]'), ['a']);
  const once = toggleFavourite([], 'c:vrindavan:nidhivan');
  assert.deepEqual(once, ['c:vrindavan:nidhivan']);
  assert.deepEqual(toggleFavourite(once, 'c:vrindavan:nidhivan'), []);
});
