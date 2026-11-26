import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dispatchFix, LeaseRegistry, type LeaseRequest } from './lease-registry.ts';

const req = (purpose: LeaseRequest['purpose'], over: Partial<LeaseRequest> = {}): LeaseRequest => ({
  purpose,
  sessionId: `${purpose}-session`,
  background: false,
  accuracy: 'balanced',
  consentVersion: 'v1',
  ...over,
});

test('no leases means the native task must be stopped', () => {
  assert.equal(new LeaseRegistry().policy(), null);
});

test('policy is derived from all active leases; none can be silently downgraded', () => {
  const r = new LeaseRegistry();
  r.acquire(req('shravan', { accuracy: 'balanced', background: false }));
  assert.deepEqual(r.policy(), { background: false, accuracy: 'balanced', purposes: ['shravan'] });
  r.acquire(req('yatra', { accuracy: 'high', background: true }));
  assert.deepEqual(r.policy(), {
    background: true,
    accuracy: 'high',
    purposes: ['yatra', 'shravan'],
  });
});

test('releasing one purpose keeps the task for the others; releasing the last stops it', () => {
  const r = new LeaseRegistry();
  const y = r.acquire(req('yatra', { background: true, accuracy: 'high' }));
  const s = r.acquire(req('shravan'));
  assert.ok(y.granted && s.granted);
  if (!y.granted || !s.granted) return;
  // stopping audio must not stop the recording
  assert.deepEqual(r.release(s.lease.id)?.purposes, ['yatra']);
  assert.equal(r.release(y.lease.id), null, 'task stops when no lease remains');
});

test('only one active session per purpose (no second Yatra)', () => {
  const r = new LeaseRegistry();
  assert.equal(r.acquire(req('yatra')).granted, true);
  assert.deepEqual(r.acquire(req('yatra', { sessionId: 'other' })), {
    granted: false,
    reason: 'ALREADY_ACTIVE',
  });
});

test('stop-all releases everything and makes in-flight callbacks stale', () => {
  const r = new LeaseRegistry();
  r.acquire(req('yatra'));
  r.acquire(req('passport'));
  const gen = r.generation;
  assert.equal(r.isCurrent(gen), true);
  r.stopAll();
  assert.equal(r.policy(), null);
  assert.equal(r.isCurrent(gen), false, 'a callback from before the stop must be rejected');
  assert.equal(r.acquire(req('yatra')).granted, true, 'a deliberate new start is allowed');
});

test('revoked permission drops every lease and refuses new ones until restored', () => {
  const r = new LeaseRegistry();
  r.acquire(req('yatra'));
  r.revokePermission();
  assert.equal(r.policy(), null);
  assert.deepEqual(r.acquire(req('shravan')), { granted: false, reason: 'PERMISSION_REVOKED' });
  r.restorePermission();
  assert.equal(r.acquire(req('shravan')).granted, true);
});

test('dispatch: Yatra runs first, failures are isolated, inactive purposes are skipped', async () => {
  const r = new LeaseRegistry();
  r.acquire(req('shravan'));
  r.acquire(req('yatra'));
  const order: string[] = [];
  const failures = await dispatchFix(
    r,
    r.generation,
    { id: 'f1' },
    {
      yatra: async () => {
        await Promise.resolve();
        order.push('yatra');
      },
      shravan: () => {
        order.push('shravan');
        throw new Error('audio bug');
      },
      passport: () => void order.push('passport'), // no passport lease: must not run
    },
  );
  assert.deepEqual(order, ['yatra', 'shravan']);
  assert.equal(failures.length, 1);
  assert.equal(failures[0]?.purpose, 'shravan');
});

test('dispatch: a failing optional consumer never prevents the Yatra write', async () => {
  const r = new LeaseRegistry();
  r.acquire(req('yatra'));
  r.acquire(req('passport'));
  let persisted = 0;
  await dispatchFix(r, r.generation, 1, {
    yatra: () => void persisted++,
    passport: () => {
      throw new Error('passport bug');
    },
  });
  assert.equal(persisted, 1);
});

test('dispatch drops callbacks from a stopped generation', async () => {
  const r = new LeaseRegistry();
  r.acquire(req('yatra'));
  const stale = r.generation;
  r.stopAll();
  r.acquire(req('yatra'));
  let calls = 0;
  const failures = await dispatchFix(r, stale, 1, { yatra: () => void calls++ });
  assert.equal(calls, 0);
  assert.deepEqual(failures, []);
});
