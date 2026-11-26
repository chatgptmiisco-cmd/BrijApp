import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ACTIVE_STATES,
  canDiscard,
  canTransition,
  InvalidTransitionError,
  recoverOnLaunch,
  SESSION_STATES,
  transition,
} from './session-machine.ts';

test('the happy path: prepare → record → pause → resume → finish → saved', () => {
  let s = transition('PREPARING', 'READY');
  assert.equal(s, 'RECORDING');
  s = transition(s, 'PAUSE');
  assert.equal(s, 'PAUSED');
  s = transition(s, 'RESUME');
  assert.equal(s, 'RECORDING');
  s = transition(s, 'FINISH');
  assert.equal(s, 'FINISHING');
  assert.equal(transition(s, 'FINALIZED'), 'SAVED_LOCAL');
});

test('interruption can be resumed or finished as a partial journey', () => {
  assert.equal(transition('RECORDING', 'INTERRUPT'), 'INTERRUPTED');
  assert.equal(transition('INTERRUPTED', 'RESUME'), 'RECORDING');
  assert.equal(transition('INTERRUPTED', 'FINISH'), 'FINISHING');
  assert.equal(transition('PAUSED', 'FINISH'), 'FINISHING');
});

test('illegal transitions are rejected (a saved journey can never be re-opened or re-recorded)', () => {
  for (const [from, event] of [
    ['SAVED_LOCAL', 'RESUME'],
    ['SAVED_LOCAL', 'PAUSE'],
    ['PREPARING', 'PAUSE'],
    ['PAUSED', 'PAUSE'],
    ['FINISHING', 'RESUME'],
    ['FINISHING', 'PAUSE'],
    ['RECORDING', 'RESUME'],
    ['PAUSED', 'INTERRUPT'],
  ] as const) {
    assert.equal(canTransition(from, event), false, `${from} ${event}`);
    assert.throws(() => transition(from, event), InvalidTransitionError);
  }
});

test('only open states count as active; exactly one is allowed (the DB enforces it)', () => {
  assert.deepEqual(
    SESSION_STATES.filter((s) => ACTIVE_STATES.includes(s)),
    ['PREPARING', 'RECORDING', 'PAUSED', 'INTERRUPTED', 'FINISHING'],
  );
  assert.equal(ACTIVE_STATES.includes('SAVED_LOCAL'), false);
});

test('discard is only offered while recording, paused or interrupted', () => {
  assert.equal(canDiscard('RECORDING'), true);
  assert.equal(canDiscard('PAUSED'), true);
  assert.equal(canDiscard('INTERRUPTED'), true);
  assert.equal(canDiscard('FINISHING'), false);
  assert.equal(canDiscard('SAVED_LOCAL'), false);
  assert.equal(canDiscard('PREPARING'), false);
});

test('recovery: persisted RECORDING without a live OS task is an interruption, never assumed fine (GPS-T05)', () => {
  assert.deepEqual(
    recoverOnLaunch({ state: 'RECORDING', acceptedCount: 120, osTaskRunning: false }),
    {
      kind: 'mark-interrupted',
    },
  );
  assert.deepEqual(
    recoverOnLaunch({ state: 'RECORDING', acceptedCount: 120, osTaskRunning: true }),
    {
      kind: 'keep',
      state: 'RECORDING',
    },
  );
});

test('recovery is idempotent for PREPARING and FINISHING', () => {
  assert.deepEqual(
    recoverOnLaunch({ state: 'PREPARING', acceptedCount: 0, osTaskRunning: false }),
    {
      kind: 'discard-empty',
    },
  );
  assert.deepEqual(
    recoverOnLaunch({ state: 'PREPARING', acceptedCount: 3, osTaskRunning: false }),
    {
      kind: 'mark-interrupted',
    },
  );
  assert.deepEqual(
    recoverOnLaunch({ state: 'FINISHING', acceptedCount: 50, osTaskRunning: false }),
    {
      kind: 'resume-finalize',
    },
  );
});

test('paused and interrupted sessions are kept as they are', () => {
  for (const state of ['PAUSED', 'INTERRUPTED'] as const) {
    assert.deepEqual(recoverOnLaunch({ state, acceptedCount: 9, osTaskRunning: false }), {
      kind: 'keep',
      state,
    });
  }
});
