import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createAtlasService, MAX_PAGE } from './atlas-service.ts';
import type { AtlasBundle } from './types.ts';

const file = new URL('./atlas-public.generated.json', import.meta.url);
const bundle: AtlasBundle | null = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as AtlasBundle) : null;
const ifBundle = bundle ? test : test.skip;
const svc = bundle ? createAtlasService(bundle) : null;
const WORLD = [60, 5, 100, 40] as const;

ifBundle('pages are bounded, contiguous and cover the whole list exactly once', () => {
  const s = svc!;
  const first = s.list({ limit: 1000 });
  assert.equal(first.items.length, MAX_PAGE, 'page size is capped');
  const seen = new Set<string>();
  let cursor: string | null = null, pages = 0;
  do {
    const p = s.list({ group: 'facility', cursor, limit: 40 });
    for (const it of p.items) { assert.ok(!seen.has(it.id), `duplicate ${it.id}`); seen.add(it.id); }
    assert.equal(p.total, s.meta().groups.find((g) => g.id === 'facility')!.total);
    cursor = p.next; pages += 1;
  } while (cursor);
  assert.equal(seen.size, s.meta().groups.find((g) => g.id === 'facility')!.total);
  assert.ok(pages >= 10);
});

ifBundle('list rows are slim (no profile, claims or photos) and a page is small', () => {
  const p = svc!.list({ limit: 50 });
  const json = JSON.stringify(p);
  assert.ok(json.length < 30_000, `page is ${json.length} bytes`);
  assert.ok(!json.includes('"pf"') && !json.includes('"ph"') && !json.includes('"sc"'));
});

ifBundle('search is server-side in English, Hindi and Gujarati and honours filters', () => {
  const s = svc!;
  assert.ok(s.list({ q: 'Banke Bihari' }).items.some((x) => x.id === 'BRJ-01629'));
  assert.ok(s.list({ q: 'बांके बिहारी' }).items.some((x) => x.id === 'BRJ-01629'));
  const gu = s.list({ q: 'ગોવર્ધન' });
  assert.ok(gu.total > 0);
  assert.ok(s.list({ q: 'Govardhan', group: 'water' }).items.every((x) => x.g === 'water'));
  assert.ok(s.list({ state: 'Rajasthan', limit: 50 }).items.every((x) => x.st === 'Rajasthan'));
});

ifBundle('near queries are sorted by distance and only list mapped places', () => {
  const p = svc!.list({ near: { lat: 27.5798, lon: 77.6906, radiusM: 3000 }, limit: 30 });
  assert.ok(p.items.length > 1);
  assert.ok(p.items.every((x) => x.lat !== null && x.d !== undefined));
  const d = p.items.map((x) => x.d!);
  assert.deepEqual([...d].sort((a, b) => a - b), d);
});

ifBundle('detail is assembled on demand with evidence and nearby places; unknown ids give null', () => {
  const s = svc!;
  const d = s.detail('BRJ-01629')!;
  assert.equal(d.place.id, 'BRJ-01629');
  assert.ok(d.place.vis && d.place.ph?.length);
  assert.ok(d.near.dest.length > 0 && d.near.dest.every((x) => x.d !== undefined && x.id !== 'BRJ-01629'));
  assert.equal(s.detail('DOC-0383'), null, 'restricted-tier records are not served');
  const withEvidence = bundle!.places.find((p) => p.pf?.c?.some((c) => bundle!.claims[c]));
  assert.ok(withEvidence && s.detail(withEvidence.id)!.evidence.length > 0);
  assert.equal(s.detail('nope'), null);
});

ifBundle('map tiles are clustered per viewport, small, and never contain suppressed or unconfirmed places', () => {
  const s = svc!;
  const zoomedOut = s.map({ bbox: WORLD, zoom: 9 });
  const clusters = zoomedOut.features.filter((f) => f.t === 'c');
  assert.ok(clusters.length > 0);
  assert.ok(zoomedOut.features.length <= 800);
  const represented = zoomedOut.features.reduce((a, f) => a + (f.t === 'c' ? f.c : 1), 0);
  assert.equal(represented, zoomedOut.inBox, 'cluster counts add up to the places in the box');
  assert.ok(JSON.stringify(zoomedOut).length < 120_000);
  const hidden = new Set(['BRJ-01804', 'BRJ-01799', 'DOC-0383']);
  for (const zoom of [9, 12, 14, 17]) for (const f of s.map({ bbox: WORLD, zoom }).features) if (f.t === 'p') assert.ok(!hidden.has(f.id), f.id);
  const pts = s.map({ bbox: [77.68, 27.57, 77.70, 27.59], zoom: 16 }).features;
  assert.ok(pts.some((f) => f.t === 'p' && f.id === 'BRJ-01629'));
  assert.equal(s.map({ bbox: WORLD, zoom: 12, group: 'water' }).inBox, s.meta().groups.find((g) => g.id === 'water')!.mapped);
});

ifBundle('meta is small and carries real counts', () => {
  const m = svc!.meta();
  assert.ok(JSON.stringify(m).length < 20_000);
  assert.equal(m.total, bundle!.places.length);
  assert.equal(m.groups.reduce((a, g) => a + g.total, 0), m.total);
});
