import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanPlaceName, parsePlace, parseSuggestions } from './places-logic.ts';
import { phoneForEdit, isPhone10, phoneInput, EMPTY_DRAFT, validateDraft } from './seva-logic.ts';

test('a Places result becomes state, district, city, PIN and address; missing parts stay empty', () => {
  const p = parsePlace({
    formattedAddress: 'Parikrama Marg, Vrindavan, Uttar Pradesh 281121, India',
    addressComponents: [
      { longText: 'Vrindavan', types: ['locality', 'political'] },
      { longText: 'Mathura', types: ['administrative_area_level_3', 'political'] },
      { longText: 'Uttar Pradesh', types: ['administrative_area_level_1', 'political'] },
      { longText: '281121', types: ['postal_code'] },
    ],
  });
  assert.deepEqual(p, { state: 'Uttar Pradesh', district: 'Mathura', city: 'Vrindavan', address: 'Parikrama Marg, Vrindavan, Uttar Pradesh 281121, India', pincode: '281121' });
  assert.deepEqual(parsePlace({}), { state: '', district: '', city: '', address: '', pincode: '' });
});

test('suggestions are read from the autocomplete response and bad entries are skipped', () => {
  const s = parseSuggestions({ suggestions: [
    { placePrediction: { placeId: 'a', structuredFormat: { mainText: { text: 'Vrindavan' }, secondaryText: { text: 'Uttar Pradesh, India' } } } },
    { placePrediction: { text: { text: 'no id' } } },
    { queryPrediction: {} },
  ] });
  assert.deepEqual(s, [{ placeId: 'a', main: 'Vrindavan', secondary: 'Uttar Pradesh, India' }]);
  assert.deepEqual(parseSuggestions(null), []);
});

test('phone fields take digits only, at most 10, and must be exactly 10', () => {
  assert.equal(phoneInput('+91 98765-43210abc'), '9198765432');
  assert.equal(phoneInput('98a76'), '9876');
  assert.equal(isPhone10('9876543210'), true);
  assert.equal(isPhone10('987654321'), false);
  const base = { ...EMPTY_DRAFT, name: 'Shri Gaushala', description: 'A cow shelter near Mathura.', categories: ['gau_seva'], city: 'Mathura', regNumber: 'REG123' };
  assert.equal(validateDraft({ ...base, phone: '98765' }).phone, true);
  assert.equal(validateDraft({ ...base, phone: '9876543210' }).phone, undefined);
  assert.equal(validateDraft({ ...base, phone: '9876543210', whatsapp: '12' }).whatsapp, true);
  assert.equal(validateDraft({ ...base, phone: '98765' }).contact, true);
});

test('stored numbers with a country code are shown as 10 digits for editing', () => {
  assert.equal(phoneForEdit('+91 98765 43210'), '9876543210');
  assert.equal(phoneForEdit('098765 43210'), '9876543210');
  assert.equal(phoneForEdit(null), '');
  assert.equal(phoneForEdit('0565 2423456'), '0565 2423456');
});

test('district and division suffixes are dropped from picked names', () => {
  assert.equal(cleanPlaceName('Mathura District'), 'Mathura');
  assert.equal(cleanPlaceName('Agra Division'), 'Agra');
  assert.equal(cleanPlaceName('Uttar Pradesh'), 'Uttar Pradesh');
});
