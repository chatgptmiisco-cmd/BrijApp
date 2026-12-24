import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canEditIcons, countdown, defaultDraft, draftProblem, findConflict, formatIst, istToMs, monthGrid, msToIstInput, nextUpcoming, restoreAfter, shiftMonth, statusOf, wouldApply } from './app-icons.ts';
import type { IconCatalogueRow, IconScheduleRow, IconSettings } from './types.ts';

const cat = (id: string, available = true): IconCatalogueRow => ({ id, category: 'festival', name: id, names: {}, previewRef: '', available });
const catalogue = [cat('holi'), cat('diwali'), cat('shri_radha'), cat('divine_bansuri'), cat('gone', false)];
const sched = (id: string, start: string, end: string, over: Partial<IconScheduleRow> = {}): IconScheduleRow => ({
  id, festival: id, icon: 'holi', published: true, startsAt: new Date(istToMs(start)).toISOString(), endsAt: new Date(istToMs(end)).toISOString(),
  startsIst: start.replace('T', ' '), endsIst: end.replace('T', ' '), status: 'upcoming', ...over,
});
const settings = (over: Partial<IconSettings> = {}): IconSettings => ({ remoteEnabled: false, activeIcon: null, defaultIcon: null, updatedAt: '2027-01-01T00:00:00Z', ...over });

test('IST: wall clock converts to the right UTC instant and back', () => {
  assert.equal(new Date(istToMs('2027-03-22 00:00')).toISOString(), '2027-03-21T18:30:00.000Z');
  assert.equal(new Date(istToMs('2027-03-22T05:45')).toISOString(), '2027-03-22T00:15:00.000Z');
  assert.equal(msToIstInput(Date.parse('2027-03-21T18:30:00Z')), '2027-03-22T00:00');
  assert.ok(Number.isNaN(istToMs('soon')));
  assert.equal(formatIst(Date.parse('2027-03-21T18:30:00Z'), { time: true }), '22 Mar 2027, 00:00 IST');
});

test('draft validation: name, icon, dates, order and the 45-day limit', () => {
  const ok = { festival: 'Holi', icon: 'holi', startsLocal: '2027-03-22T00:00', endsLocal: '2027-03-24T00:00' };
  assert.equal(draftProblem(ok), null);
  assert.equal(draftProblem({ ...ok, festival: ' ' }), 'name');
  assert.equal(draftProblem({ ...ok, icon: '' }), 'icon');
  assert.equal(draftProblem({ ...ok, endsLocal: '' }), 'dates');
  assert.equal(draftProblem({ ...ok, endsLocal: '2027-03-22T00:00' }), 'order');
  assert.equal(draftProblem({ ...ok, endsLocal: '2027-05-22T00:00' }), 'length');
});

test('conflicts: overlap is found, back-to-back and drafts are not, editing ignores itself', () => {
  const rows = [sched('a', '2027-03-22T00:00', '2027-03-24T00:00'), sched('d', '2027-04-01T00:00', '2027-04-03T00:00', { published: false })];
  const d = (s: string, e: string) => ({ festival: 'X', icon: 'holi', startsLocal: s, endsLocal: e });
  assert.equal(findConflict(d('2027-03-23T00:00', '2027-03-25T00:00'), rows)?.id, 'a');
  assert.equal(findConflict(d('2027-03-24T00:00', '2027-03-26T00:00'), rows), null);
  assert.equal(findConflict(d('2027-04-02T00:00', '2027-04-04T00:00'), rows), null);
  assert.equal(findConflict(d('2027-03-23T00:00', '2027-03-25T00:00'), rows, 'a'), null);
});

test('status and the next upcoming window', () => {
  const now = Date.parse('2027-03-23T00:00:00Z');
  const live = sched('live', '2027-03-22T00:00', '2027-03-25T00:00');
  const later = sched('later', '2027-06-01T00:00', '2027-06-02T00:00');
  const sooner = sched('sooner', '2027-04-01T00:00', '2027-04-02T00:00');
  assert.equal(statusOf(live, now), 'live');
  assert.equal(statusOf(sched('e', '2027-01-01T00:00', '2027-01-02T00:00'), now), 'ended');
  assert.equal(statusOf(sched('d', '2027-04-01T00:00', '2027-04-02T00:00', { published: false }), now), 'draft');
  assert.equal(nextUpcoming([later, live, sooner], now)?.id, 'sooner');
  assert.equal(nextUpcoming([live], now), null);
});

test('wouldApply mirrors the server order: live window, pinned, default, built-in; unavailable icons are skipped', () => {
  const now = Date.parse('2027-03-23T00:00:00Z');
  const live = sched('live', '2027-03-22T00:00', '2027-03-25T00:00', { icon: 'holi' });
  const data = (s: IconSettings, rows: IconScheduleRow[]) => ({ catalogue, schedules: rows, settings: s });
  assert.deepEqual(wouldApply(data(settings({ activeIcon: 'diwali' }), [live]), now), { icon: 'holi', source: 'schedule', festival: 'live' });
  assert.equal(wouldApply(data(settings({ activeIcon: 'diwali', defaultIcon: 'shri_radha' }), []), now).icon, 'diwali');
  assert.equal(wouldApply(data(settings({ activeIcon: 'gone', defaultIcon: 'shri_radha' }), []), now).icon, 'shri_radha');
  assert.equal(wouldApply(data(settings(), []), now).icon, null);
  assert.equal(restoreAfter(settings({ defaultIcon: 'shri_radha' }), catalogue), 'shri_radha');
  assert.equal(restoreAfter(settings({ activeIcon: 'diwali', defaultIcon: 'shri_radha' }), catalogue), 'diwali');
  assert.equal(restoreAfter(settings(), catalogue), null);
});

test('calendar: a window is one continuous strip, an exclusive midnight end does not touch the next day, weeks split it', () => {
  const holi = sched('holi', '2027-03-22T00:00', '2027-03-24T00:00'); // 22nd and 23rd only
  const weeks = monthGrid('2027-03', [holi]);
  const bars = weeks.flatMap((w) => w.bars);
  assert.equal(bars.length, 1);
  assert.equal(bars[0]!.span, 2);
  assert.equal(bars[0]!.startCol, 0); // 22 Mar 2027 is a Monday
  const long = sched('long', '2027-03-25T00:00', '2027-03-30T00:00'); // Thu 25 .. Mon 29, crosses a week
  const parts = monthGrid('2027-03', [long]).flatMap((w) => w.bars);
  assert.deepEqual(parts.map((b) => b.span), [4, 1]);
  assert.equal(parts[0]!.startsHere && !parts[0]!.endsHere, true);
  assert.equal(shiftMonth('2027-12', 1), '2028-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
});

test('countdown, default draft and permissions', () => {
  const now = Date.parse('2027-03-01T00:00:00Z');
  assert.equal(countdown(now + 5 * 86400000, now), 'in 5 days');
  assert.equal(countdown(now + 3 * 3600000, now), 'in 3 hours');
  assert.equal(countdown(now - 1, now), 'now');
  assert.equal(draftProblem({ ...defaultDraft(now, 'holi'), festival: 'Holi' }), null);
  assert.equal(canEditIcons('owner'), true);
  assert.equal(canEditIcons('content_manager'), true);
  for (const r of ['viewer', 'analyst', 'support', undefined]) assert.equal(canEditIcons(r), false);
});
