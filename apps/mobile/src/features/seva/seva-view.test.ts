import assert from 'node:assert/strict';
import { test } from 'node:test';
import { campaignsOfNgo, campaignsOfType, toCampaignView, toNgoView } from './seva-view.ts';

const item = (id: string, kind: 'ngo' | 'campaign', data: Record<string, string | number | boolean | null>) => ({ id, kind, data, sample: true, createdAt: 'x' });

test('an NGO is verified only when the content says so', () => {
  assert.equal(toNgoView(item('n', 'ngo', { city: 'Mathura', name_en: 'A' }), 'en').verified, false);
  assert.equal(toNgoView(item('n', 'ngo', { city: 'Mathura', name_en: 'A', verified: false }), 'en').verified, false);
  assert.equal(toNgoView(item('n', 'ngo', { city: 'Mathura', name_en: 'A', verified: true }), 'en').verified, true);
  assert.equal(toNgoView(item('n', 'ngo', { city: 'Mathura', name_en: 'A', verified: 'yes' }), 'en').verified, false);
});

test('campaign types and grouping', () => {
  const mk = (id: string, ngo: string, type?: string) => toCampaignView(item(id, 'campaign', { ngo, title_en: id, ...(type ? { type } : {}) }), 'en');
  const all = [mk('a', 'n1', 'volunteer'), mk('b', 'n1', 'goods'), mk('c', 'n2'), mk('d', 'n2', 'cash')];
  assert.equal(campaignsOfType(all, 'volunteer').length, 1);
  assert.equal(campaignsOfType(all, 'goods').length, 1);
  assert.equal(campaignsOfType(all, 'all').length, 4);
  assert.equal(all[3]?.type, '', 'an unknown type is not guessed');
  assert.deepEqual(campaignsOfNgo(all, 'n2').map((c) => c.id), ['c', 'd']);
});
