import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OwnerLifecycle, type OwnerChange } from './owner-lifecycle.ts';

const change: OwnerChange = { fromOwnerId: 'a', toOwnerId: 'b', reason: 'account-switch' };

test('teardowns run in registration order and receive the change', async () => {
  const lc = new OwnerLifecycle();
  const calls: string[] = [];
  lc.register('location', (c) => void calls.push(`location:${c.fromOwnerId}->${c.toOwnerId}`));
  lc.register('audio', async () => {
    await Promise.resolve();
    calls.push('audio');
  });
  const failures = await lc.runTeardowns(change);
  assert.deepEqual(calls, ['location:a->b', 'audio']);
  assert.equal(failures.length, 0);
});

test('a failing teardown never blocks the others and is reported', async () => {
  const lc = new OwnerLifecycle();
  const calls: string[] = [];
  lc.register('first', () => void calls.push('first'));
  lc.register('broken', () => {
    throw new Error('boom');
  });
  lc.register('last', () => void calls.push('last'));
  const failures = await lc.runTeardowns(change);
  assert.deepEqual(calls, ['first', 'last']);
  assert.equal(failures.length, 1);
  assert.equal(failures[0]?.name, 'broken');
});

test('re-registering a name replaces it; unregister removes it', async () => {
  const lc = new OwnerLifecycle();
  const calls: string[] = [];
  lc.register('sync', () => void calls.push('old'));
  const off = lc.register('sync', () => void calls.push('new'));
  await lc.runTeardowns(change);
  assert.deepEqual(calls, ['new']);
  off();
  await lc.runTeardowns(change);
  assert.deepEqual(calls, ['new']);
  assert.deepEqual(lc.names, []);
});
