import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimateListenMinutes, hasVoiceFor, SAMPLE_STORIES, speechLanguageFor, type StoryLang } from './stories.ts';

const LANGS: StoryLang[] = ['hi', 'en', 'hinglish', 'gu'];
const DEVANAGARI = /[ऀ-ॿ]/;
const GUJARATI = /[઀-૿]/;

test('every sample story is complete in all four languages and marked as sample', () => {
  assert.ok(SAMPLE_STORIES.length >= 4);
  const ids = new Set(SAMPLE_STORIES.map((s) => s.id));
  assert.equal(ids.size, SAMPLE_STORIES.length);
  for (const s of SAMPLE_STORIES) {
    assert.equal(s.sample, true);
    for (const l of LANGS) {
      assert.ok(s.title[l].trim().length > 0, `${s.id} title ${l}`);
      assert.ok(s.body[l].trim().length > 40, `${s.id} body ${l}`);
    }
  }
});

test('scripts match their language: Hindi in Devanagari, Gujarati in Gujarati, Latin for English and Hinglish', () => {
  for (const s of SAMPLE_STORIES) {
    assert.ok(DEVANAGARI.test(s.body.hi) && !GUJARATI.test(s.body.hi), s.id);
    assert.ok(GUJARATI.test(s.body.gu) && !DEVANAGARI.test(s.body.gu), s.id);
    assert.ok(!DEVANAGARI.test(s.body.en) && !GUJARATI.test(s.body.en), s.id);
    assert.ok(!DEVANAGARI.test(s.body.hinglish) && !GUJARATI.test(s.body.hinglish), s.id);
  }
});

test('stories carry no coordinates or trigger data (manual listening only)', () => {
  for (const s of SAMPLE_STORIES) {
    assert.deepEqual(Object.keys(s).sort(), ['body', 'id', 'region', 'sample', 'title']);
  }
});

test('speech language and installed-voice detection', () => {
  assert.equal(speechLanguageFor('hi'), 'hi-IN');
  assert.equal(speechLanguageFor('gu'), 'gu-IN');
  assert.equal(speechLanguageFor('hinglish'), 'en-IN');
  assert.equal(hasVoiceFor([{ language: 'hi-IN' }, { language: 'en_US' }], 'hi-IN'), true);
  assert.equal(hasVoiceFor([{ language: 'en_US' }], 'gu-IN'), false);
  assert.equal(hasVoiceFor([{ language: 'en_US' }], 'en-IN'), true);
  assert.equal(hasVoiceFor([], 'hi-IN'), false);
});

test('the listening time is an estimate from the word count, at least one minute', () => {
  assert.equal(estimateListenMinutes(''), 1);
  assert.equal(estimateListenMinutes('one two three'), 1);
  assert.equal(estimateListenMinutes(Array(420).fill('word').join(' ')), 3);
});
