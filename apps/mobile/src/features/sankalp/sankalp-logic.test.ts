import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays,
  daysInMonth,
  eachDay,
  isLocalDate,
  localDateOf,
  monthRange,
  startOfWeek,
  weekdayMonday0,
  weekRange,
} from './dates.ts';
import {
  checkLog,
  checkUndo,
  completedMala,
  evaluate,
  isDueOn,
  lastLoggedDate,
  malaProgress,
  periodRange,
  totalInRange,
  validateGoal,
  type GoalDefinition,
  type GoalEvent,
} from './sankalp-logic.ts';

const goal = (over: Partial<GoalDefinition> = {}): GoalDefinition => ({
  id: 'g1',
  title: 'Naam jap',
  kind: 'count',
  unit: 'jap',
  target: 108,
  cadence: 'daily',
  timezone: 'Asia/Kolkata',
  startDate: '2026-11-01',
  endDate: null,
  status: 'active',
  isJap: true,
  reminderTime: null,
  ...over,
});

const ev = (id: string, localDate: string, delta: number): GoalEvent => ({
  id,
  goalId: 'g1',
  delta,
  localDate,
  provenance: 'jap',
  correctionOf: null,
});

test('local date is computed in the goal time zone, not the device zone', () => {
  // 2026-11-25 20:00 UTC is already 26 Nov 01:30 in India (UTC+5:30)
  const ms = Date.UTC(2026, 10, 25, 20, 0, 0);
  assert.equal(localDateOf(ms, 'Asia/Kolkata'), '2026-11-26');
  assert.equal(localDateOf(ms, 'UTC'), '2026-11-25');
  assert.equal(localDateOf(ms, 'America/Los_Angeles'), '2026-11-25');
  // just before / after local midnight in India (18:29:59 UTC = 23:59:59 IST)
  assert.equal(localDateOf(Date.UTC(2026, 10, 26, 18, 29, 59), 'Asia/Kolkata'), '2026-11-26');
  assert.equal(localDateOf(Date.UTC(2026, 10, 26, 18, 30, 0), 'Asia/Kolkata'), '2026-11-27');
});

test('date arithmetic is exact across month, year and leap-day boundaries', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(daysInMonth(2028, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);
  assert.deepEqual(monthRange('2026-02-14'), { from: '2026-02-01', to: '2026-02-28' });
  assert.equal(isLocalDate('2026-02-30'), false);
  assert.equal(isLocalDate('2026-13-01'), false);
  assert.equal(isLocalDate('26-11-01'), false);
  assert.throws(() => addDays('nonsense', 1), RangeError);
});

test('weeks start on Monday', () => {
  assert.equal(weekdayMonday0('2026-11-23'), 0); // Monday
  assert.equal(weekdayMonday0('2026-11-29'), 6); // Sunday
  assert.equal(startOfWeek('2026-11-26'), '2026-11-23');
  assert.deepEqual(weekRange('2026-11-29'), { from: '2026-11-23', to: '2026-11-29' });
  assert.deepEqual(eachDay('2026-11-30', '2026-12-02'), ['2026-11-30', '2026-12-01', '2026-12-02']);
});

test('SAN-T01: 108 jap logged in one day completes today; tomorrow is independent', () => {
  const g = goal();
  const events = Array.from({ length: 108 }, (_, i) => ev(`t${i}`, '2026-11-26', 1));
  const today = periodRange(g, '2026-11-26');
  const t = evaluate(totalInRange(events, today.from, today.to), g.target);
  assert.equal(t.done, true);
  assert.equal(t.total, 108);
  const tomorrow = periodRange(g, '2026-11-27');
  const t2 = evaluate(totalInRange(events, tomorrow.from, tomorrow.to), g.target);
  assert.equal(t2.done, false);
  assert.equal(t2.total, 0);
});

test('extra jap above target is kept, never discarded; only the display fraction is clamped', () => {
  const p = evaluate(150, 108);
  assert.equal(p.total, 150);
  assert.equal(p.fraction, 1);
  assert.equal(p.done, true);
  assert.equal(p.remaining, 0);
});

test('corrections are negative events: totals recompute, nothing is edited', () => {
  const events = [
    ev('a', '2026-11-26', 1),
    ev('b', '2026-11-26', 1),
    { ...ev('c', '2026-11-26', -1), provenance: 'correction' as const, correctionOf: 'b' },
  ];
  assert.equal(totalInRange(events, '2026-11-26', '2026-11-26'), 1);
});

test('undo cannot push a day below zero', () => {
  assert.deepEqual(checkUndo(0, 1), { ok: false, reason: 'WOULD_GO_BELOW_ZERO' });
  assert.deepEqual(checkUndo(3, 4), { ok: false, reason: 'WOULD_GO_BELOW_ZERO' });
  assert.deepEqual(checkUndo(3, 1), { ok: true });
});

test('periods: weekly, monthly and cumulative goals', () => {
  assert.deepEqual(periodRange(goal({ cadence: 'weekly' }), '2026-11-26'), {
    from: '2026-11-23',
    to: '2026-11-29',
  });
  assert.deepEqual(periodRange(goal({ cadence: 'monthly' }), '2026-11-26'), {
    from: '2026-11-01',
    to: '2026-11-30',
  });
  assert.deepEqual(
    periodRange(
      goal({ cadence: 'once', startDate: '2026-01-01', endDate: '2026-12-31' }),
      '2026-06-01',
    ),
    {
      from: '2026-01-01',
      to: '2026-12-31',
    },
  );
});

test('a missed period is neutral: lifetime total is untouched', () => {
  const events = [ev('a', '2026-11-20', 108), ev('b', '2026-11-26', 40)];
  assert.equal(totalInRange(events, '2026-01-01', '2026-12-31'), 148);
  assert.equal(lastLoggedDate(events), '2026-11-26');
});

test('due-ness respects status, start and end dates', () => {
  assert.equal(isDueOn(goal(), '2026-11-26'), true);
  assert.equal(isDueOn(goal({ status: 'paused' }), '2026-11-26'), false);
  assert.equal(isDueOn(goal({ status: 'archived' }), '2026-11-26'), false);
  assert.equal(isDueOn(goal(), '2026-10-31'), false, 'before start');
  assert.equal(isDueOn(goal({ endDate: '2026-11-25' }), '2026-11-26'), false, 'after end');
});

test('logging checks: only positive bounded amounts on active goals', () => {
  assert.deepEqual(checkLog(goal(), 1), { ok: true });
  assert.deepEqual(checkLog(goal(), 0), { ok: false, reason: 'NOT_POSITIVE' });
  assert.deepEqual(checkLog(goal(), -5), { ok: false, reason: 'NOT_POSITIVE' });
  assert.deepEqual(checkLog(goal(), 1.5), { ok: false, reason: 'NOT_POSITIVE' });
  assert.deepEqual(checkLog(goal(), 1_000_000), { ok: false, reason: 'TOO_LARGE' });
  assert.deepEqual(checkLog(goal({ status: 'paused' }), 1), {
    ok: false,
    reason: 'GOAL_NOT_ACTIVE',
  });
});

test('goal validation reports every problem', () => {
  const ok = {
    title: 'Jap',
    kind: 'count' as const,
    target: 108,
    cadence: 'daily' as const,
    startDate: '2026-11-01',
    endDate: null,
    reminderTime: '06:30',
  };
  assert.deepEqual(validateGoal(ok), []);
  assert.ok(validateGoal({ ...ok, title: '  ' }).some((i) => i.field === 'title'));
  assert.ok(validateGoal({ ...ok, target: 0 }).some((i) => i.field === 'target'));
  assert.ok(validateGoal({ ...ok, target: 1_000_000_001 }).some((i) => i.field === 'target'));
  assert.ok(validateGoal({ ...ok, target: 2.5 }).some((i) => i.field === 'target'));
  assert.ok(validateGoal({ ...ok, kind: 'binary', target: 3 }).some((i) => i.code === 'INVALID'));
  assert.ok(validateGoal({ ...ok, endDate: '2026-10-01' }).some((i) => i.field === 'endDate'));
  assert.ok(validateGoal({ ...ok, reminderTime: '25:99' }).some((i) => i.field === 'reminderTime'));
});

test('digital mala: beads, malas and the completion moment', () => {
  assert.deepEqual(malaProgress(0), { malas: 0, beadsInCurrent: 0 });
  assert.deepEqual(malaProgress(107), { malas: 0, beadsInCurrent: 107 });
  assert.deepEqual(malaProgress(108), { malas: 1, beadsInCurrent: 0 });
  assert.deepEqual(malaProgress(250), { malas: 2, beadsInCurrent: 34 });
  assert.equal(completedMala(108), true);
  assert.equal(completedMala(216), true);
  assert.equal(completedMala(107), false);
  assert.equal(completedMala(0), false);
});

test('a goal logged just before and after local midnight lands on the right days (SAN-T06)', () => {
  const before = localDateOf(Date.UTC(2026, 10, 26, 18, 29, 59), 'Asia/Kolkata');
  const after = localDateOf(Date.UTC(2026, 10, 26, 18, 30, 1), 'Asia/Kolkata');
  const events = [ev('a', before, 1), ev('b', after, 1)];
  assert.equal(totalInRange(events, '2026-11-26', '2026-11-26'), 1);
  assert.equal(totalInRange(events, '2026-11-27', '2026-11-27'), 1);
});
