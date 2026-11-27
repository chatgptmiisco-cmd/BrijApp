import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AUDIO_LANGUAGE_CHOICES,
  bcp47Tag,
  intlLocaleFor,
  isAudioLanguage,
  isLocale,
  localeFromDevice,
  LOCALES,
  resolveAudioLanguage,
  usesTallScript,
} from './index.ts';

test('device language maps to a sensible first-run locale', () => {
  assert.equal(localeFromDevice(['hi-IN', 'en-US']), 'hi');
  assert.equal(localeFromDevice(['HI']), 'hi');
  assert.equal(localeFromDevice(['en-GB']), 'en');
  assert.equal(localeFromDevice(['ta-IN']), 'en');
  assert.equal(localeFromDevice(['gu-IN']), 'gu');
  assert.equal(localeFromDevice(['GU']), 'gu');
  assert.equal(localeFromDevice([]), 'en');
  assert.equal(localeFromDevice([null, undefined, '']), 'en');
});

test('locale guard and intl tags', () => {
  for (const l of LOCALES) assert.equal(isLocale(l), true);
  assert.equal(isLocale('fr'), false);
  assert.equal(isLocale(undefined), false);
  assert.equal(intlLocaleFor('hi'), 'hi-IN');
  assert.equal(intlLocaleFor('hinglish'), 'en-IN');
  assert.equal(intlLocaleFor('gu'), 'gu-IN');
});

test('four supported languages, with standards tags', () => {
  assert.deepEqual([...LOCALES], ['hi', 'en', 'hinglish', 'gu']);
  assert.equal(bcp47Tag('hinglish'), 'hi-Latn-IN');
  assert.equal(bcp47Tag('gu'), 'gu-IN');
  assert.equal(bcp47Tag('en'), 'en-IN');
});

test('Hindi and Gujarati use the tall-script line height', () => {
  assert.equal(usesTallScript('hi'), true);
  assert.equal(usesTallScript('gu'), true);
  assert.equal(usesTallScript('en'), false);
  assert.equal(usesTallScript('hinglish'), false);
});

test('audio language is separate from the interface language', () => {
  assert.equal(isAudioLanguage('app'), true);
  assert.equal(isAudioLanguage('gu'), true);
  assert.equal(isAudioLanguage('fr'), false);
  assert.deepEqual([...AUDIO_LANGUAGE_CHOICES], ['app', 'hi', 'en', 'hinglish', 'gu']);
  assert.equal(resolveAudioLanguage('app', 'gu'), 'gu', 'follows the app when unset');
  assert.equal(resolveAudioLanguage('hi', 'gu'), 'hi', 'an explicit audio choice wins');
});
