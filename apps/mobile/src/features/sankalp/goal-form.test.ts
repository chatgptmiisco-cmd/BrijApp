import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNewGoalInput, goalFormErrors, type GoalFormValues } from './goal-form.ts';

const base: GoalFormValues = { name: 'Morning jap', kind: 'count', target: '108', cadence: 'daily', isJap: false, creditYatra: false };

test('units follow the kind: times for counts, minutes for durations, jap for jap', () => {
  assert.equal(buildNewGoalInput(base).unit, 'times');
  assert.equal(buildNewGoalInput({ ...base, kind: 'duration' }).unit, 'minutes');
  assert.equal(buildNewGoalInput({ ...base, kind: 'binary' }).unit, 'times');
  assert.equal(buildNewGoalInput({ ...base, isJap: true }).unit, 'jap');
});

test('yatra credit applies to plain count goals only', () => {
  const credited = buildNewGoalInput({ ...base, creditYatra: true });
  assert.equal(credited.unit, 'journeys');
  assert.equal(credited.creditSource, 'yatra');
  for (const v of [{ kind: 'duration' as const }, { kind: 'binary' as const }, { isJap: true }]) {
    const g = buildNewGoalInput({ ...base, creditYatra: true, ...v });
    assert.equal(g.creditSource, undefined);
    assert.notEqual(g.unit, 'journeys');
  }
  assert.ok(!('creditSource' in buildNewGoalInput(base)));
});

test('the target text becomes a number; empty becomes 0 and the name is passed untouched for the store to validate', () => {
  assert.equal(buildNewGoalInput({ ...base, target: '' }).target, 0);
  assert.equal(buildNewGoalInput({ ...base, target: '21' }).target, 21);
  assert.equal(buildNewGoalInput({ ...base, name: '  x ' }).title, '  x ');
});

test('refusals map to the right fields', () => {
  assert.deepEqual(goalFormErrors({ issues: [{ field: 'title' }] }), { name: 'name', target: undefined });
  assert.deepEqual(goalFormErrors({ issues: [{ field: 'target' }, { field: 'title' }] }), { name: 'name', target: 'target' });
  assert.deepEqual(goalFormErrors({ error: 'STORAGE' }), { form: 'storage' });
  assert.deepEqual(goalFormErrors({ error: 'NO_OWNER' }), { form: 'storage' });
});
