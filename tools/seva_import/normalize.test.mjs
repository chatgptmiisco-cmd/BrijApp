import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classify, cleanEmail, cleanPhone, cleanWebsite, dedupe, normalizeOsm, orgType } from './normalize.mjs';

const geo = { state: 'Uttar Pradesh', district: 'Mathura' };

test('maps real tags and invents nothing', () => {
  const r = normalizeOsm({ type: 'node', id: 1, lat: 27.5742253, lon: 77.694804, tags: { name: 'Friends of Vrindavan', office: 'ngo', phone: '+91 565 2442771;+91 9412279139', email: 'INFO@friendsofvrindavan.com', website: 'www.friendsofvrindavan.com' } }, geo, '2026-12-11');
  assert.equal(r.name, 'Friends of Vrindavan');
  assert.equal(r.phone, '+91 565 2442771');
  assert.equal(r.email, 'info@friendsofvrindavan.com');
  assert.equal(r.website, 'http://www.friendsofvrindavan.com/');
  assert.equal(r.status, 'listed');
  assert.equal(r.origin, 'imported');
  assert.equal(r.source_key, 'osm:node/1');
  assert.equal(r.description, null);
  assert.equal(r.whatsapp, null);
  assert.equal(r.last_checked, null);
  assert.deepEqual(r.help_options ?? [], []);
  assert.equal(r.sources[0].licence.includes('ODbL'), true);
  assert.equal(r.state, 'Uttar Pradesh');
  assert.equal(r.district, 'Mathura');
});

test('unnamed, commercial and private elements are skipped', () => {
  assert.equal(normalizeOsm({ type: 'node', id: 2, lat: 1, lon: 1, tags: { office: 'ngo' } }, geo, 'x'), null);
  assert.equal(normalizeOsm({ type: 'node', id: 3, lat: 1, lon: 1, tags: { name: 'Mehta Nursing Home', amenity: 'social_facility' } }, geo, 'x'), null);
  assert.equal(normalizeOsm({ type: 'node', id: 4, lat: 1, lon: 1, tags: { name: 'Care Home', amenity: 'social_facility', 'operator:type': 'private' } }, geo, 'x'), null);
});

test('junk contact values are dropped', () => {
  assert.equal(cleanPhone('12'), null);
  assert.equal(cleanEmail('nope'), null);
  assert.equal(cleanWebsite('javascript:alert(1)'), null);
  assert.equal(cleanWebsite('https://x.org/a'), 'https://x.org/a');
});

test('classification and type', () => {
  assert.ok(classify({ amenity: 'animal_shelter' }, 'Shri Radha Gaushala').includes('gau_seva'));
  assert.ok(classify({ amenity: 'social_facility', 'social_facility:for': 'senior' }, 'Vridh Ashram').includes('elderly'));
  assert.deepEqual(classify({ office: 'ngo' }, 'Plain Name'), ['other']);
  assert.equal(orgType({}, 'Sri Gau Sewa Gaushala'), 'gaushala');
  assert.equal(orgType({ office: 'ngo' }, 'Helping Hands'), 'ngo');
  assert.equal(orgType({}, 'Shri Ram Trust'), 'trust');
});

test('descriptions are kept only from the source and tagged by script', () => {
  const r = normalizeOsm({ type: 'way', id: 5, center: { lat: 27, lon: 77 }, tags: { name: 'X Foundation', office: 'foundation', description: 'हम गायों की सेवा करते हैं' } }, geo, 'x');
  assert.equal(r.description_lang, 'hi');
  assert.equal(r.lat, 27);
});

test('dedupe removes the same organisation mapped twice, keeps the richer record', () => {
  const base = { state: 'Uttar Pradesh', city: 'Mathura', lat: 27.5, lng: 77.6 };
  const a = { ...base, name: 'Shri Gaushala', dedupe_key: 'k', source_key: 'osm:node/1', phone: null, email: null, website: null, description: null, address: null, whatsapp: null, district: null, hours: null };
  const b = { ...a, source_key: 'osm:node/2', lat: 27.5001, phone: '123456789', email: 'a@b.org' };
  const far = { ...a, source_key: 'osm:node/3', lat: 28.5 };
  const { kept, dropped } = dedupe([a, b, far]);
  assert.equal(kept.length, 2);
  assert.equal(dropped.length, 1);
  assert.ok(kept.some((r) => r.source_key === 'osm:node/2'));
});
