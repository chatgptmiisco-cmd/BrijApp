import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KIND_META, CONTENT_KINDS, numberOrNull, pickLocalized, validateContent } from './content-types.ts';

test('every kind has a title field and all keys are unique', () => {
  for (const k of CONTENT_KINDS) {
    const keys = KIND_META[k].fields.map((f) => f.key);
    assert.equal(new Set(keys).size, keys.length, k);
    assert.ok(keys.includes(`${KIND_META[k].titleBase}_en`), k);
  }
});

test('required fields, numbers, dates and references are checked', () => {
  assert.deepEqual(
    validateContent('story', { region: '', title_en: 'a', body_en: 'b' }).map((i) => i.field),
    ['region'],
  );
  assert.deepEqual(validateContent('story', { region: 'Govardhan', title_en: 'a', body_en: 'b' }), []);
  const place = { region: 'R', name_en: 'P' };
  assert.deepEqual(validateContent('place', place), []);
  assert.equal(validateContent('place', { ...place, latitude: 95, longitude: 10 })[0]?.code, 'OUT_OF_RANGE');
  assert.equal(validateContent('place', { ...place, latitude: 'x', longitude: 10 })[0]?.code, 'BAD_NUMBER');
  assert.equal(validateContent('place', { ...place, latitude: 27.5 })[0]?.field, 'longitude', 'one coordinate alone is refused');
  assert.deepEqual(validateContent('place', { ...place, latitude: '27.5', longitude: '77.4' }), []);

  const ev = { community: 'c1', title_en: 'Satsang', date: '2026-12-01' };
  assert.equal(validateContent('event', ev, {})[0]?.code, 'MISSING_REF');
  assert.deepEqual(validateContent('event', ev, { community: new Set(['c1']) }), []);
  assert.equal(validateContent('event', { ...ev, date: '2026-02-30' }, { community: new Set(['c1']) })[0]?.code, 'BAD_DATE');
  assert.equal(validateContent('event', { ...ev, capacity: 0 }, { community: new Set(['c1']) })[0]?.code, 'OUT_OF_RANGE');
});

test('localized text falls back to English, then to any language that has it', () => {
  const d = { title_en: 'Hello', title_hi: 'नमस्ते', title_gu: '' };
  assert.equal(pickLocalized(d, 'title', 'hi'), 'नमस्ते');
  assert.equal(pickLocalized(d, 'title', 'gu'), 'Hello');
  assert.equal(pickLocalized({ title_hi: 'x' }, 'title', 'gu'), 'x');
  assert.equal(pickLocalized({}, 'title', 'en'), '');
  assert.equal(numberOrNull('27.5'), 27.5);
  assert.equal(numberOrNull(''), null);
  assert.equal(numberOrNull('abc'), null);
});

test('a campaign type must be volunteer or goods when given', () => {
  const base = { ngo: 'n1', title_en: 'Drive', about_en: 'About' };
  const existing = { ngo: new Set(['n1']) };
  assert.deepEqual(validateContent('campaign', base, existing), []);
  assert.deepEqual(validateContent('campaign', { ...base, type: 'goods' }, existing), []);
  assert.equal(validateContent('campaign', { ...base, type: 'cash' }, existing)[0]?.field, 'type');
});
