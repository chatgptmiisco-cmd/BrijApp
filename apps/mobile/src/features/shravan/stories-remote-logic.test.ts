import assert from 'node:assert/strict';
import test from 'node:test';
import { rowToContentItem, storiesSelect } from './stories-remote-logic.ts';
import { toStoryView } from './story-view.ts';

const row = (over = {}) => ({
  id: 'govardhan-dharan',
  title: { en: 'Krishna Lifts Govardhan', hi: 'कृष्ण ने गोवर्धन उठाया' },
  region: 'Govardhan',
  category: 'leela',
  status: 'published',
  text: 'Once, in Braj, the rains came down.',
  ...over,
});

test('a published row becomes a real (non-sample) story the screens can show', () => {
  const item = rowToContentItem(row(), 'en')!;
  assert.equal(item.sample, false);
  const view = toStoryView(item, 'en');
  assert.equal(view.title, 'Krishna Lifts Govardhan');
  assert.equal(view.region, 'Govardhan');
  assert.equal(view.body, 'Once, in Braj, the rains came down.');
});

test('a draft row is flagged as not reviewed (sample)', () => {
  assert.equal(rowToContentItem(row({ status: 'draft' }), 'en')!.sample, true);
});

test('the title follows the language and falls back to English', () => {
  assert.equal(toStoryView(rowToContentItem(row(), 'hi')!, 'hi').title, 'कृष्ण ने गोवर्धन उठाया');
  assert.equal(toStoryView(rowToContentItem(row({ title: { en: 'Only English' } }), 'gu')!, 'gu').title, 'Only English');
});

test('rows without text, title or id are dropped', () => {
  assert.equal(rowToContentItem(row({ text: '  ' }), 'en'), null);
  assert.equal(rowToContentItem(row({ text: null }), 'en'), null);
  assert.equal(rowToContentItem(row({ title: {} }), 'en'), null);
  assert.equal(rowToContentItem(row({ id: '' }), 'en'), null);
});

test('the select list never accepts a language it does not know', () => {
  assert.equal(storiesSelect('hi'), 'id,title,region,category,status,text:body->>hi');
  assert.equal(storiesSelect("hi'); drop"), 'id,title,region,category,status,text:body->>en');
});
