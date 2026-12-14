import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  contactActions, diffForUpdate, draftPayload, EMPTY_DRAFT, EMPTY_FILTERS, locationLine, mapCard, mapDetail,
  needsReview, requirementsAreCurrent, searchParams, telUrl, toManageDraft, validateDraft, whatsappUrl, mailUrl, webUrl,
} from './seva-logic.ts';

test('mapDetail keeps absent data absent (no invented fields)', () => {
  const o = mapDetail({ id: 'a', name: 'Test Gaushala', status: 'listed', categories: ['gau_seva'] });
  assert.equal(o.phone, null);
  assert.equal(o.description, null);
  assert.deepEqual(o.helpOptions, []);
  assert.equal(contactActions(o).length, 0);
});

test('unknown statuses never become verified; non-public statuses fall back to listed', () => {
  assert.equal(mapCard({ id: '1', name: 'x', status: 'verified' }).status, 'verified');
  assert.equal(mapCard({ id: '1', name: 'x', status: 'something' }).status, 'listed');
  assert.equal(mapCard({ id: '1', name: 'x' }).status, 'listed');
});

test('help options are filtered to the allowed list', () => {
  assert.deepEqual(mapCard({ id: '1', name: 'x', help_options: ['volunteer', 'bank_account', 'donate'] }).helpOptions, ['volunteer', 'donate']);
});

test('contact links are built only from valid data', () => {
  assert.equal(telUrl('+91 98765 43210'), 'tel:+919876543210');
  assert.equal(telUrl('12'), null);
  assert.equal(whatsappUrl('98765 43210'), 'https://wa.me/919876543210');
  assert.equal(whatsappUrl('+91 98765 43210'), 'https://wa.me/919876543210');
  assert.equal(whatsappUrl('0123'), null);
  assert.equal(mailUrl('a@b.org'), 'mailto:a@b.org');
  assert.equal(mailUrl('not-an-email'), null);
  assert.equal(webUrl('javascript:alert(1)'), null);
  assert.equal(webUrl('https://x.org'), 'https://x.org');
});

test('contact actions appear only for existing data and in priority order', () => {
  const o = mapDetail({ id: 'a', name: 'X', phone: '0565 2423456', email: 'hi@x.org', website: 'https://x.org', lat: 27.5, lng: 77.6 });
  assert.deepEqual(contactActions(o).map((a) => a.kind), ['call', 'email', 'website']);
});

test('requirements are current only when confirmed recently', () => {
  const now = new Date('2026-12-11');
  assert.equal(requirementsAreCurrent({ requirements: 'Blankets', requirementsConfirmedOn: '2026-11-01' }, now), true);
  assert.equal(requirementsAreCurrent({ requirements: 'Blankets', requirementsConfirmedOn: '2025-01-01' }, now), false);
  assert.equal(requirementsAreCurrent({ requirements: 'Blankets', requirementsConfirmedOn: null }, now), false);
  assert.equal(requirementsAreCurrent({ requirements: null, requirementsConfirmedOn: '2026-12-01' }, now), false);
});

test('search params: trims and passes no coordinates', () => {
  const p = searchParams({ ...EMPTY_FILTERS, q: '  gau ', state: 'Uttar Pradesh', district: 'Mathura' }, 40);
  assert.equal(p.p_q, 'gau');
  assert.equal(p.p_district, 'Mathura');
  assert.equal(p.p_lat, null);
  assert.equal(p.p_sort, 'name');
  assert.equal(p.p_offset, 40);
  assert.equal(searchParams(EMPTY_FILTERS, 0).p_q, null);
  assert.equal(searchParams({ ...EMPTY_FILTERS, verifiedOnly: true }, 0).p_status, 'verified');
});

test('formatting helpers', () => {
  assert.equal(locationLine({ city: 'Mathura', district: 'Mathura', state: 'Uttar Pradesh' }), 'Mathura, Uttar Pradesh');
  assert.equal(locationLine({ city: null, district: null, state: null }), '');
});

test('registration validation and payload', () => {
  const e = validateDraft(EMPTY_DRAFT);
  assert.ok(e.name && e.description && e.categories && e.city && e.contact && e.regNumber);
  const ok = { ...EMPTY_DRAFT, name: 'Shri Gau Seva Trust', description: 'We look after abandoned cows in Vrindavan.', categories: ['gau_seva'], city: 'Vrindavan', phone: '9876543210', regNumber: 'REG/123' };
  assert.deepEqual(validateDraft(ok), {});
  const p = draftPayload({ ...ok, services: 'Fodder, medical care\nshelter' });
  assert.equal(p.name, 'Shri Gau Seva Trust');
  assert.deepEqual(p.services, ['Fodder', 'medical care', 'shelter']);
  assert.equal('email' in p, false);
  assert.equal(validateDraft({ ...ok, email: 'bad' }).email, true);
});

test('manage diff sends only changed fields and flags material ones', () => {
  const o = mapDetail({ id: 'a', name: 'X', description: 'Old', phone: '111111111', categories: ['gau_seva'] });
  const d = toManageDraft(o);
  assert.deepEqual(diffForUpdate(o, d), {});
  const patch = diffForUpdate(o, { ...d, description: 'New text', phone: '222222222' });
  assert.deepEqual(patch, { description: 'New text', phone: '222222222' });
  assert.equal(needsReview(patch), true);
  assert.equal(needsReview({ description: 'x' }), false);
});
