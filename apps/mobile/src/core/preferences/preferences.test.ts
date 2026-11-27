import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultPreferences, parsePreferences, serialisePreference } from './preferences.ts';

test('empty storage yields defaults, with the device locale as the language', () => {
  const p = parsePreferences([], 'hi');
  assert.deepEqual(p, defaultPreferences('hi'));
  assert.equal(p.themeChoice, 'vrindavan');
  assert.equal(p.onboardingCompleted, false);
  assert.equal(p.hapticsEnabled, true);
});

test('valid stored values are restored', () => {
  const p = parsePreferences(
    [
      { key: 'themeChoice', value: 'shyam' },
      { key: 'language', value: 'hinglish' },
      { key: 'onboardingCompleted', value: 'true' },
      { key: 'hapticsEnabled', value: 'false' },
      { key: 'textScale', value: 'large' },
    ],
    'en',
  );
  assert.deepEqual(p, {
    themeChoice: 'shyam',
    language: 'hinglish',
    audioLanguage: 'app',
    onboardingCompleted: true,
    hapticsEnabled: false,
    textScale: 'large',
  });
});

test('corrupt, unknown or hostile values fall back to safe defaults', () => {
  const p = parsePreferences(
    [
      { key: 'themeChoice', value: 'neon' },
      { key: 'language', value: '../../etc' },
      { key: 'onboardingCompleted', value: 'yes' },
      { key: 'hapticsEnabled', value: '1' },
      { key: 'textScale', value: 'huge' },
      { key: 'isAdmin', value: 'true' },
    ],
    'en',
  );
  assert.deepEqual(p, defaultPreferences('en'));
  assert.ok(!('isAdmin' in p));
});

test('system theme choice is accepted', () => {
  assert.equal(
    parsePreferences([{ key: 'themeChoice', value: 'system' }], 'en').themeChoice,
    'system',
  );
});

test('serialisation round-trips through the parser', () => {
  const rows = [
    { key: 'themeChoice', value: serialisePreference('themeChoice', 'govardhan') },
    { key: 'onboardingCompleted', value: serialisePreference('onboardingCompleted', true) },
    { key: 'textScale', value: serialisePreference('textScale', 'extraLarge') },
  ];
  const p = parsePreferences(rows, 'en');
  assert.equal(p.themeChoice, 'govardhan');
  assert.equal(p.onboardingCompleted, true);
  assert.equal(p.textScale, 'extraLarge');
});

test('Gujarati is a valid interface language and the audio language is a separate setting', () => {
  const p = parsePreferences(
    [
      { key: 'language', value: 'gu' },
      { key: 'audioLanguage', value: 'hi' },
    ],
    'en',
  );
  assert.equal(p.language, 'gu');
  assert.equal(p.audioLanguage, 'hi', 'audio language is stored independently of the app language');
  const bad = parsePreferences([{ key: 'audioLanguage', value: 'klingon' }], 'en');
  assert.equal(bad.audioLanguage, 'app', 'an unknown audio language falls back to following the app');
});
