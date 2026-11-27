import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isValidReminderTime,
  parseReminderTime,
  planReminderSync,
  REMINDER_PRESETS,
  reminderIdFor,
} from './reminders.ts';

test('reminder times parse strictly as HH:MM (24 hour)', () => {
  assert.deepEqual(parseReminderTime('06:30'), { hour: 6, minute: 30 });
  assert.deepEqual(parseReminderTime('23:59'), { hour: 23, minute: 59 });
  assert.deepEqual(parseReminderTime('00:00'), { hour: 0, minute: 0 });
  for (const bad of ['24:00', '12:60', '6:30', '0630', '', '12:5', 'ab:cd', '12:30:00']) {
    assert.equal(parseReminderTime(bad), null, bad);
  }
  assert.equal(parseReminderTime(null), null);
  assert.equal(parseReminderTime(undefined), null);
});

test('every preset is a valid time', () => {
  for (const p of REMINDER_PRESETS) assert.equal(isValidReminderTime(p), true, p);
});

test('only active goals with a valid time are scheduled; paused, archived and unset are not', () => {
  const plan = planReminderSync(
    [
      { id: 'a', status: 'active', reminderTime: '07:00' },
      { id: 'b', status: 'paused', reminderTime: '08:00' },
      { id: 'c', status: 'archived', reminderTime: '09:00' },
      { id: 'd', status: 'active', reminderTime: null },
      { id: 'e', status: 'active', reminderTime: '25:99' },
    ],
    [],
  );
  assert.deepEqual(plan.schedule, [{ id: reminderIdFor('a'), hour: 7, minute: 0 }]);
});

test('sync cancels our existing reminders and nothing else, so it is idempotent', () => {
  const plan = planReminderSync(
    [{ id: 'a', status: 'active', reminderTime: '07:00' }],
    ['sankalp-a', 'sankalp-old', 'other-app-thing', 'chat-42'],
  );
  assert.deepEqual([...plan.cancel].sort(), ['sankalp-a', 'sankalp-old']);
  assert.equal(plan.schedule.length, 1);
  // running the same plan twice yields the same final state
  const again = planReminderSync([{ id: 'a', status: 'active', reminderTime: '07:00' }], ['sankalp-a']);
  assert.deepEqual(again.schedule, plan.schedule);
});

test('deleting or pausing a goal removes its reminder on the next sync', () => {
  const plan = planReminderSync([{ id: 'a', status: 'paused', reminderTime: '07:00' }], ['sankalp-a', 'sankalp-gone']);
  assert.deepEqual([...plan.cancel].sort(), ['sankalp-a', 'sankalp-gone']);
  assert.deepEqual(plan.schedule, []);
});
