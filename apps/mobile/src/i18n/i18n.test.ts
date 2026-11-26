import assert from 'node:assert/strict';
import { test } from 'node:test';
import en from './resources/en.ts';
import hi from './resources/hi.ts';
import hinglish from './resources/hinglish.ts';

type Tree = { [k: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.set(key, v);
    else for (const [ck, cv] of flatten(v, key)) out.set(ck, cv);
  }
  return out;
}

const tokens = (s: string) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

const base = flatten(en as unknown as Tree);

for (const [name, resource] of [
  ['hi', hi],
  ['hinglish', hinglish],
] as const) {
  const other = flatten(resource as unknown as Tree);

  test(`${name}: has exactly the same keys as English`, () => {
    assert.deepEqual([...other.keys()].sort(), [...base.keys()].sort());
  });

  test(`${name}: no empty strings and identical interpolation tokens`, () => {
    for (const [key, value] of other) {
      assert.ok(value.trim().length > 0, `${name}.${key} is empty`);
      assert.deepEqual(tokens(value), tokens(base.get(key) as string), `${name}.${key} tokens`);
    }
  });
}

test('Hindi strings use Devanagari, Hinglish and English do not', () => {
  const dev = /[ऀ-ॿ]/;
  const hiAll = flatten(hi as unknown as Tree);
  const hingAll = flatten(hinglish as unknown as Tree);
  const enAll = flatten(en as unknown as Tree);
  assert.ok(dev.test(hiAll.get('nav.explore') as string));
  for (const [key, value] of hingAll)
    assert.ok(!dev.test(value), `hinglish.${key} contains Devanagari`);
  for (const [key, value] of enAll) assert.ok(!dev.test(value), `en.${key} contains Devanagari`);
});

test('navigation labels match the owner-specified wording', () => {
  assert.equal(hi.nav.explore, 'ब्रज दर्शन');
  assert.equal(hi.nav.profile, 'प्रोफ़ाइल');
  assert.equal(hi.home.startParikrama, 'परिक्रमा शुरू करें');
  assert.equal(hinglish.home.startParikrama, 'Parikrama Shuru Karein');
  assert.equal(hinglish.modules.yatra.name, 'Meri Braj Yatra');
  assert.equal(hi.modules.yatra.name, 'मेरी ब्रज यात्रा');
});
