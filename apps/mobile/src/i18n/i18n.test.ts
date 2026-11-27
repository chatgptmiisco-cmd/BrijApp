import assert from 'node:assert/strict';
import { test } from 'node:test';
import en from './resources/en.ts';
import hi from './resources/hi.ts';
import gu from './resources/gu.ts';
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
  ['gu', gu],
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

test('Gujarati is complete: Gujarati script only (plus GPS/km/QR/OTP/Wi-Fi), never Devanagari', () => {
  const guAll = flatten(gu as unknown as Tree);
  const gujarati = /[઀-૿]/;
  const devanagari = /[ऀ-ॿ]/;
  const allowedLatin = ['GPS', 'km', 'QR', 'OTP', 'Wi-Fi'];
  for (const [key, value] of guAll) {
    assert.ok(!devanagari.test(value), `gu.${key} contains Devanagari`);
    let rest = value.replace(/\{\{\s*\w+\s*\}\}/g, '');
    for (const word of allowedLatin) rest = rest.split(word).join('');
    // a string that is only a number token plus a unit (e.g. "{{value}} km") has no words to translate
    const hasWords = rest.replace(/[\s·.,:;()%\-–—/0-9]/g, '').length > 0;
    if (hasWords) assert.ok(gujarati.test(value), `gu.${key} has no Gujarati text`);
    const leftover = /[A-Za-z]+/.exec(rest);
    assert.ok(leftover === null, `gu.${key} contains untranslated Latin text: ${leftover?.[0] ?? ''}`);
  }
});

test('Gujarati uses the mandatory devotional terminology exactly', () => {
  assert.equal(gu.common.appName, 'મારું વ્રજ');
  assert.equal(gu.home.greeting, 'રાધે રાધે');
  assert.equal(gu.modules.yatra.name, 'મારી વ્રજ યાત્રા');
  assert.equal(gu.modules.shravan.name, 'વ્રજ શ્રવણ');
  assert.equal(gu.modules.passport.name, 'વ્રજ યાત્રા પાસપોર્ટ');
  assert.equal(gu.modules.sankalp.name, 'મારો સંકલ્પ');
  assert.equal(gu.modules.parivar.name, 'મારો વ્રજ પરિવાર');
  assert.equal(gu.modules.seva.name, 'મારી સેવા');
  assert.equal(gu.home.startParikrama, 'પરિક્રમા શરૂ કરો');
  assert.equal(gu.yatra.historyCta, 'મારી યાત્રાઓ');
  assert.equal(gu.settings.title, 'સેટિંગ્સ');
  assert.equal(gu.settings.language.title, 'ભાષા');
  assert.ok(gu.sankalp.tplJap.includes('નામ જપ'), 'Naam Jap template uses નામ જપ');
});

test('tight UI labels stay short in every language (tab bar, status pills, buttons)', () => {
  const graphemes = (s: string) => [...new Intl.Segmenter('und', { granularity: 'grapheme' }).segment(s)].length;
  for (const [name, r] of [['en', en], ['hi', hi], ['hinglish', hinglish], ['gu', gu]] as const) {
    for (const key of ['home', 'explore', 'yatra', 'parivar', 'profile'] as const) {
      const label = r.nav[key];
      assert.ok(graphemes(label) <= 12, `${name}.nav.${key} "${label}" is ${graphemes(label)} characters (tab bar limit 12)`);
    }
    assert.ok(graphemes(r.common.comingSoon) <= 16, `${name}.common.comingSoon too long`);
  }
});
