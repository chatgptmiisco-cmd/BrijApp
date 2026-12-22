import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { curate, PER_TOWN_CAP } from './curation.ts';
import type { AtlasBundle } from './types.ts';

const file = new URL('./atlas-public.generated.json', import.meta.url);
const bundle: AtlasBundle | null = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as AtlasBundle) : null;
const skip = bundle ? false : 'atlas-public.generated.json not generated';

test('curation keeps a small deterministic town-bound set', { skip }, () => {
  const set = curate(bundle!.places);
  assert.ok(set.length > 30 && set.length < 300);
  assert.deepEqual(curate(bundle!.places), set);
  assert.equal(new Set(set.map((c) => c.id)).size, set.length);
});

test('curation respects the per-town cap and includes well-known places', { skip }, () => {
  const set = curate(bundle!.places);
  const per = new Map<string, number>();
  for (const c of set) per.set(c.town, (per.get(c.town) ?? 0) + 1);
  assert.ok(Math.max(...per.values()) <= PER_TOWN_CAP);
  const names = set.map((c) => bundle!.places.find((p) => p.id === c.id)?.n.en);
  assert.ok(names.includes('Prem Mandir'));
  assert.ok(names.includes('Manasi Ganga'));
  assert.ok(!set.some((c) => c.id === 'BRJ-01804' || c.id === 'BRJ-01799'));
});
