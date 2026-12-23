import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARTWORK_KEYS } from '../../theme/artwork-keys.ts';
import { GUIDE_UI } from './guide-ui-copy.ts';
import { ALL_TOURS } from './tours/index.ts';

const LANGS = ['en', 'hi', 'hinglish', 'gu'] as const;
const LATIN = /[A-Za-z]/;
const DEVANAGARI = /[\u0900-\u097F]/;
const GUJARATI = /[\u0A80-\u0AFF]/;
const noPlaceholders = (s: string) => s.replace(/\{\{\w+\}\}/g, '');

function allTexts(lang: (typeof LANGS)[number]): string[] {
  const out: string[] = [];
  for (const t of ALL_TOURS) {
    const c = t.copy[lang];
    out.push(c.title, c.summary, c.what, c.why);
    for (const s of t.steps) out.push(c.steps[s.id]?.title ?? '', c.steps[s.id]?.body ?? '');
  }
  return out;
}

test('there are tours, with unique ids and a sensible size', () => {
  assert.ok(ALL_TOURS.length >= 9, `expected at least 9 tours, found ${ALL_TOURS.length}`);
  assert.equal(new Set(ALL_TOURS.map((t) => t.id)).size, ALL_TOURS.length);
  for (const t of ALL_TOURS) {
    assert.ok(t.steps.length >= 3 && t.steps.length <= 6, `${t.id}: ${t.steps.length} steps`);
    assert.equal(new Set(t.steps.map((s) => s.id)).size, t.steps.length, `${t.id}: duplicate step id`);
    assert.ok(t.route.startsWith('/'), `${t.id}: route`);
    assert.ok(Number.isInteger(t.version) && t.version >= 1, `${t.id}: version`);
    if (t.art) assert.ok((ARTWORK_KEYS as readonly string[]).includes(t.art), `${t.id}: unknown artwork ${t.art}`);
  }
});

test('every tour and step has wording in all four languages', () => {
  for (const t of ALL_TOURS) {
    for (const lang of LANGS) {
      const c = t.copy[lang];
      assert.ok(c, `${t.id}/${lang}: missing copy`);
      for (const k of ['title', 'summary', 'what', 'why'] as const) assert.ok(c[k].trim().length > 0, `${t.id}/${lang}/${k}`);
      for (const s of t.steps) {
        assert.ok(c.steps[s.id]?.title.trim(), `${t.id}/${lang}/${s.id}: title`);
        assert.ok(c.steps[s.id]?.body.trim(), `${t.id}/${lang}/${s.id}: body`);
      }
      const extra = Object.keys(c.steps).filter((id) => !t.steps.some((s) => s.id === id));
      assert.deepEqual(extra, [], `${t.id}/${lang}: copy for unknown steps`);
    }
  }
});

test('scripts are right: Gujarati has no Latin letters, Hindi is Devanagari, Hinglish is Latin', () => {
  for (const text of allTexts('gu')) {
    assert.ok(!LATIN.test(noPlaceholders(text)), `Gujarati contains Latin letters: ${text}`);
    assert.ok(GUJARATI.test(text), `Gujarati text is not Gujarati: ${text}`);
  }
  for (const text of allTexts('hi')) assert.ok(DEVANAGARI.test(text), `Hindi text is not Devanagari: ${text}`);
  for (const text of [...allTexts('hinglish'), ...allTexts('en')]) {
    assert.ok(!DEVANAGARI.test(text) && !GUJARATI.test(text), `Latin-script text contains another script: ${text}`);
  }
});

test('wording stays short enough for slow or elderly readers', () => {
  for (const t of ALL_TOURS) {
    for (const lang of LANGS) {
      const c = t.copy[lang];
      assert.ok(c.what.length <= 280 && c.why.length <= 280, `${t.id}/${lang}: what/why too long`);
      for (const s of t.steps) assert.ok((c.steps[s.id]?.body.length ?? 0) <= 260, `${t.id}/${lang}/${s.id}: body too long`);
    }
  }
});

test('a tutorial can never trigger a real action: taps only open things', () => {
  for (const t of ALL_TOURS) {
    t.steps.forEach((s, i) => {
      if (s.kind !== 'tap') return;
      assert.equal(s.safe, 'navigation', `${t.id}/${s.id}: tap steps must be navigation only`);
      assert.ok(s.target, `${t.id}/${s.id}: a tap step needs a target`);
      assert.ok(t.steps[i + 1]?.route, `${t.id}/${s.id}: the step after a tap must name the screen it opens`);
    });
    for (const s of t.steps) {
      if (s.target) assert.ok(/^[a-z]+(\.[a-z0-9-]+)+$/i.test(s.target), `${t.id}/${s.id}: bad target id ${s.target}`);
      assert.ok(!/(submit|save|pay|donate|send|delete|record-start)/i.test(s.target ?? ''), `${t.id}/${s.id}: target looks consequential`);
    }
  }
});

test('the guide system own wording is complete in every language', () => {
  const keys = Object.keys(GUIDE_UI.en);
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(GUIDE_UI[lang]).sort(), [...keys].sort(), `${lang}: keys differ from English`);
    for (const k of keys) {
      const v = (GUIDE_UI[lang] as Record<string, string>)[k] ?? '';
      assert.ok(v.trim().length > 0, `${lang}/${k}`);
      const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join();
      assert.equal(ph(v), ph((GUIDE_UI.en as Record<string, string>)[k] ?? ''), `${lang}/${k}: placeholders differ`);
      if (lang === 'gu') assert.ok(!LATIN.test(noPlaceholders(v)), `gu/${k}: Latin letters`);
    }
  }
});
