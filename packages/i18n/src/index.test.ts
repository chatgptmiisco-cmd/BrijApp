import assert from 'node:assert/strict';
import { test } from 'node:test';
import { intlLocaleFor, isLocale, localeFromDevice, LOCALES } from './index.ts';

test('device language maps to a sensible first-run locale', () => {
  assert.equal(localeFromDevice(['hi-IN', 'en-US']), 'hi');
  assert.equal(localeFromDevice(['HI']), 'hi');
  assert.equal(localeFromDevice(['en-GB']), 'en');
  assert.equal(localeFromDevice(['ta-IN']), 'en');
  assert.equal(localeFromDevice([]), 'en');
  assert.equal(localeFromDevice([null, undefined, '']), 'en');
});

test('locale guard and intl tags', () => {
  for (const l of LOCALES) assert.equal(isLocale(l), true);
  assert.equal(isLocale('fr'), false);
  assert.equal(isLocale(undefined), false);
  assert.equal(intlLocaleFor('hi'), 'hi-IN');
  assert.equal(intlLocaleFor('hinglish'), 'en-IN');
});
