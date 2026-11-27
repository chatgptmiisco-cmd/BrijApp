import assert from 'node:assert/strict';
import { test } from 'node:test';
import { artForKey, filterStories, regionsOf, toStoryView } from './story-view.ts';

const item = (id: string, region: string, title: string, body: string, sample = true) => ({
  id,
  kind: 'story' as const,
  data: { region, title_en: title, body_en: body, title_hi: '', body_hi: '' },
  sample,
  createdAt: 'x',
});

test('a story view picks the language with English fallback and an estimated length', () => {
  const v = toStoryView(item('s1', 'Govardhan', 'Giriraj', 'a b c'), 'hi');
  assert.equal(v.title, 'Giriraj');
  assert.equal(v.minutes, 1);
  assert.equal(v.sample, true);
});

test('the illustration for a story is stable', () => {
  assert.equal(artForKey('sample-giriraj'), artForKey('sample-giriraj'));
});

test('search and region filters combine; regions are unique', () => {
  const all = [
    toStoryView(item('a', 'Govardhan', 'Mansi Ganga', 'water'), 'en'),
    toStoryView(item('b', 'Govardhan', 'Parikrama', 'walk'), 'en'),
    toStoryView(item('c', 'Vrindavan', 'Banke', 'temple'), 'en'),
  ];
  assert.equal(filterStories(all, '', '').length, 3);
  assert.equal(filterStories(all, 'ganga', '').length, 1);
  assert.equal(filterStories(all, '', 'Vrindavan').length, 1);
  assert.equal(filterStories(all, 'temple', 'Govardhan').length, 0);
  assert.equal(filterStories(all, 'GOVARDHAN', '').length, 2, 'search also matches the region');
  assert.deepEqual(regionsOf(all), ['Govardhan', 'Vrindavan']);
});
