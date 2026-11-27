import assert from 'node:assert/strict';
import { test } from 'node:test';
import { citiesOf, filterCommunities, splitDate, toCommunityView, toEventView, upcomingEvents } from './parivar-view.ts';

const item = (id: string, data: Record<string, string | number | boolean | null>, sample = true) => ({
  id,
  kind: 'event' as const,
  data,
  sample,
  createdAt: 'x',
});

test('events are built with capacity as a number or null, never invented', () => {
  const e = toEventView(item('e1', { community: 'c1', title_en: 'Satsang', date: '2026-12-13', capacity: 40 }), 'en');
  assert.equal(e.capacity, 40);
  assert.equal(e.where, '');
  assert.equal(toEventView(item('e2', { community: 'c1', title_en: 'X', date: '2026-12-13' }), 'en').capacity, null);
});

test('upcoming events are soonest first, past and unreadable dates are dropped', () => {
  const mk = (id: string, date: string) => toEventView(item(id, { community: 'c', title_en: id, date }), 'en');
  const list = upcomingEvents([mk('later', '2027-01-10'), mk('past', '2026-11-01'), mk('soon', '2026-12-13'), mk('bad', 'soon'), mk('today', '2026-11-27')], '2026-11-27');
  assert.deepEqual(list.map((e) => e.id), ['today', 'soon', 'later']);
});

test('dates split without a time zone', () => {
  assert.deepEqual(splitDate('2026-12-13'), { year: 2026, month: 11, day: 13 });
  assert.equal(splitDate('13/12/2026'), null);
});

test('cities are unique and sorted; search and city filters combine', () => {
  const c = (id: string, city: string, name: string) => toCommunityView({ ...item(id, { city, name_en: name, about_en: 'about' }), kind: 'community' as const }, 'en');
  const all = [c('1', 'Delhi', 'Delhi Satsang'), c('2', 'Ahmedabad', 'Brij Group'), c('3', 'Ahmedabad', 'Seva Group')];
  assert.deepEqual(citiesOf(all), ['Ahmedabad', 'Delhi']);
  assert.equal(filterCommunities(all, '', '').length, 3);
  assert.equal(filterCommunities(all, '', 'Ahmedabad').length, 2);
  assert.equal(filterCommunities(all, 'seva', 'Ahmedabad').length, 1);
  assert.equal(filterCommunities(all, 'seva', 'Delhi').length, 0);
});
