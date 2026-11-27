import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Fix } from '@mera-braj/tracking-core';
import { publishFixes, registerFixConsumer } from './fix-bus.ts';
import { LeaseRegistry, type LeaseRequest } from './lease-registry.ts';

const req = (purpose: LeaseRequest['purpose']): LeaseRequest => ({
  purpose,
  sessionId: 's',
  background: true,
  accuracy: 'high',
  consentVersion: 'v',
});
const fix = (n: number): Fix => ({ id: `f${n}`, latitude: 27.5, longitude: 77.4, timestampMs: n, accuracyM: 8 });

test('status and subscribe report purposes without coordinates; unsubscribe stops events', () => {
  const r = new LeaseRegistry();
  const seen: string[][] = [];
  const off = r.subscribe((s) => seen.push([...s.purposes]));
  assert.equal(r.status().active, false);
  const a = r.acquire(req('yatra'));
  assert.equal(a.granted, true);
  r.acquire(req('shravan'));
  if (a.granted) r.release(a.lease.id);
  r.stopAll();
  off();
  r.acquire(req('passport'));
  assert.deepEqual(seen, [['yatra'], ['yatra', 'shravan'], ['shravan'], []]);
  assert.equal(r.status().purposes[0], 'passport');
});

test('a throwing status listener does not break the registry or other listeners', () => {
  const r = new LeaseRegistry();
  let calls = 0;
  r.subscribe(() => {
    throw new Error('bad observer');
  });
  r.subscribe(() => {
    calls += 1;
  });
  assert.equal(r.acquire(req('yatra')).granted, true);
  assert.equal(calls, 1);
});

test('optional consumers only get fixes while they hold a lease, and failures are isolated', async () => {
  const r = new LeaseRegistry();
  const got: string[] = [];
  const offS = registerFixConsumer('shravan', (f) => {
    got.push(`shravan:${f.id}`);
  });
  const offP = registerFixConsumer('passport', () => {
    throw new Error('passport bug');
  });
  r.acquire(req('yatra'));
  assert.deepEqual(await publishFixes(r, r.generation, [fix(1)]), [], 'no shravan/passport lease: nothing delivered');

  r.acquire(req('shravan'));
  r.acquire(req('passport'));
  const failures = await publishFixes(r, r.generation, [fix(2), fix(3)]);
  assert.deepEqual(got, ['shravan:f2', 'shravan:f3'], 'shravan still receives every fix');
  assert.equal(failures.length, 2);
  assert.equal(failures[0]?.purpose, 'passport');

  const stale = r.generation;
  r.stopAll();
  assert.deepEqual(await publishFixes(r, stale, [fix(4)]), [], 'a stale callback after stop delivers nothing');
  offS();
  offP();
});
