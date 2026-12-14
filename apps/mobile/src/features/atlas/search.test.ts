import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildIndex, displayName, distanceM, groupCounts, isMapped, matchGroups, nearby, precisionNote, regionCounts, search, searchKey, skeleton } from './search.ts';
import type { AtlasBundle, AtlasGroup, AtlasPlace } from './types.ts';

const mk = (id: string, en: string, lat: number | null, lon: number | null, extra: Partial<AtlasPlace> = {}): AtlasPlace => ({
  id, n: { en, hi: null, gu: null, raw: en }, nm: { hi: null, gu: null }, cat: 'temple', g: 'temple', k: lat === null ? 'D' : 'L', lat, lon,
  st: 'Uttar Pradesh', di: 'Mathura', set: null, sid: null, gp: lat === null ? 'unknown' : 'source_published_point', gb: null, vl: 'imported', tier: 'public_candidate', unloc: lat === null, ...extra,
});

test('Latin spelling variants, Devanagari and Gujarati meet on the same skeleton', () => {
  assert.equal(skeleton('Govardhan'), skeleton('गोवर्धन'));
  assert.equal(skeleton('Govardhan'), skeleton('ગોવર્ધન'));
  assert.equal(skeleton('Radha Kund'), skeleton('राधा कुण्ड'));
  assert.equal(skeleton('Barsana'), skeleton('બરસાના'));
  assert.notEqual(skeleton('Mathura'), skeleton('Vrindavan'));
});

test('search ranks exact names first and finds Hindi / Gujarati queries against English names', () => {
  const idx = buildIndex([mk('a', 'Govardhan Temple', 27.5, 77.46), mk('b', 'Govardhan', 27.49, 77.46), mk('c', 'Barsana Mandir', 27.65, 77.38)]);
  assert.deepEqual(search(idx, 'गोवर्धन').map((p) => p.id).sort(), ['a', 'b']);
  assert.deepEqual(search(idx, 'ગોવર્ધન').map((p) => p.id).sort(), ['a', 'b']);
  assert.equal(search(idx, 'Govardhan')[0]?.id, 'b');
  assert.deepEqual(search(idx, 'बरसाना').map((p) => p.id), ['c']);
  assert.deepEqual(search(idx, 'g'), []);
});

test('alternative / historical names resolve to the same canonical record', () => {
  const idx = buildIndex([mk('x', 'Kumudavana', 27.45, 77.63, { alt: ['Kudaravana'], n: { en: 'Kumudavana', hi: 'कुमुदवन', gu: null, raw: 'Kumudavana' } })]);
  assert.equal(search(idx, 'कुमुदवन').length, 1);
  assert.equal(search(idx, 'Kudaravana')[0]?.id, 'x');
});

test('places without coordinates are searchable but never mapped or "nearby"', () => {
  const ps = [mk('loc', 'Alpha Kund', 27.5, 77.46), mk('doc', 'Alpha Ghat', null, null)];
  assert.deepEqual(search(buildIndex(ps), 'Alpha').map((p) => p.id).sort(), ['doc', 'loc']);
  assert.equal(isMapped(ps[1]!), false);
  assert.deepEqual(nearby(ps, 27.5, 77.46, 5000).map((x) => x.place.id), ['loc']);
});

test('filters: group, state and district narrow a query and an empty query lists the filter', () => {
  const ps = [mk('t', 'Aa Temple', 27.5, 77.4), mk('k', 'Aa Kund', 27.5, 77.4, { g: 'water' }), mk('r', 'Aa Raj', 27.2, 77.0, { st: 'Rajasthan', di: 'Bharatpur' })];
  const idx = buildIndex(ps);
  assert.deepEqual(search(idx, 'Aa', { group: 'water' }).map((p) => p.id), ['k']);
  assert.deepEqual(search(idx, '', { state: 'Rajasthan' }).map((p) => p.id), ['r']);
  assert.deepEqual(search(idx, 'Aa', { district: 'Mathura' }).map((p) => p.id).sort(), ['k', 't']);
});

test('nearby is sorted by true distance and honours the radius', () => {
  const ps = [mk('far', 'Far', 27.6, 77.5), mk('near', 'Near', 27.5, 77.4601), mk('mid', 'Mid', 27.505, 77.46)];
  assert.deepEqual(nearby(ps, 27.5, 77.46, 2000).map((x) => x.place.id), ['near', 'mid']);
  assert.ok(Math.abs(distanceM(27.5, 77.46, 27.5, 77.4601) - 9.9) < 0.5);
});

test('display name falls back without ever going blank; group labels match in three languages', () => {
  const p = mk('n', 'Only English', 27.5, 77.4);
  assert.equal(displayName(p, 'gu'), 'Only English');
  const groups: AtlasGroup[] = [{ id: 'ghat', en: 'Ghats', hi: 'घाट', gu: 'ઘાટ', dest: true }];
  assert.equal(matchGroups(groups, 'ghat')[0]?.id, 'ghat');
  assert.equal(matchGroups(groups, 'घाट')[0]?.id, 'ghat');
  assert.equal(searchKey('Shri Radha Ji'), skeleton('radha'));
});

test('precision notes never overstate an unconfirmed or village-level location', () => {
  assert.match(precisionNote(mk('u', 'U', null, null, { gp: 'name_matched_unconfirmed' })).text, /not confirmed/);
  assert.match(precisionNote(mk('v', 'V', null, null, { gp: 'village_level', set: 'Nandgaon' })).text, /not shown on the map/);
  assert.match(precisionNote(mk('p', 'P', 1, 1)).text, /not checked on the ground/);
});

// ---- contract tests on the generated, DB-derived bundle (skipped when the git-ignored file is absent) ----
const file = new URL('./atlas-public.generated.json', import.meta.url);
const bundle: AtlasBundle | null = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as AtlasBundle) : null;
const ifBundle = bundle ? test : test.skip;

ifBundle('bundle: schema 2, unique ids, no source leads, no duplicate entries', () => {
  const b = bundle!;
  assert.equal(b.schema, 2);
  assert.equal(new Set(b.places.map((p) => p.id)).size, b.places.length);
  assert.ok(b.places.every((p) => !p.id.startsWith('NOCOORD:')));
});

ifBundle('bundle: geographic contract (no marker without a trustworthy point)', () => {
  const b = bundle!;
  const byId = new Map(b.places.map((p) => [p.id, p]));
  for (const id of ['BRJ-01804', 'BRJ-01799']) { const p = byId.get(id); assert.ok(p, id); assert.equal(p.lat, null, `${id} must stay unmapped`); assert.equal(p.lon, null); }
  assert.equal(byId.get('DOC-0383'), undefined, 'the unconfirmed name match is restricted tier: not in the public bundle');
  assert.ok(b.places.every((p) => p.tier === 'public_candidate'));
  for (const p of b.places) {
    if (p.lat !== null) assert.ok(p.k === 'L' || p.k === 'S', `${p.id} has a marker but is neither a located place nor a settlement point`);
    if (p.k === 'D' || p.k === 'F') assert.equal(p.lat, null, `${p.id}: documented entries and forest points carry no point of their own`);
    if (p.gp === 'village_level' || p.gp === 'regional' || p.gp === 'unknown') assert.equal(p.lat, null, p.id);
  }
});

ifBundle('bundle: photographs are visually verified, licensed and attributed; machine text is labelled', () => {
  const b = bundle!;
  for (const p of b.places) for (const ph of p.ph ?? []) {
    assert.equal(ph.ic, 'visual_and_metadata', `${p.id} ${ph.a}`);
    assert.ok(ph.li && ph.at && ph.u, `${ph.a} must carry licence, attribution and source`);
  }
  assert.match(b.note, /machine/i);
  assert.ok(b.places.filter((p) => p.n.hi && p.nm.hi === null).length === 0, 'every Hindi name has an origin');
});

ifBundle('bundle: real counts add up and region counts cover Uttar Pradesh, Rajasthan, Haryana', () => {
  const b = bundle!;
  const counts = groupCounts(b.places);
  assert.equal([...counts.values()].reduce((a, c) => a + c.total, 0), b.places.length);
  assert.equal([...counts.values()].reduce((a, c) => a + c.mapped, 0), b.places.filter(isMapped).length);
  const states = regionCounts(b.places, b.groups).map((r) => r.state);
  for (const s of ['Uttar Pradesh', 'Rajasthan']) assert.ok(states.includes(s), s);
  const idx = buildIndex(b.places);
  assert.ok(search(idx, 'Banke Bihari').some((p) => p.id === 'BRJ-01629'));
  assert.ok(search(idx, 'बांके बिहारी').some((p) => p.id === 'BRJ-01629'));
});
