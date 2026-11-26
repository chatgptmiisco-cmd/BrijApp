import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../storage/migration-list.ts';
import { runMigrations } from '../storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../storage/migrations.ts';
import {
  buildBatches,
  consentToServer,
  MAX_BATCH_POINTS,
  sessionToServer,
  type LocalPointRow,
  type LocalSessionRow,
} from './mappers.ts';
import {
  discardPending,
  drain,
  enqueue,
  outboxCounts,
  requeueActionRequired,
  type OutboxItem,
  type OutboxTransport,
  type SendResult,
} from './outbox.ts';

type Param = string | number | null;
const T0 = new Date('2026-11-26T10:00:00.000Z');

async function setup() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const exec: SqlExecutor = {
    execAsync: async (sql) => void raw.exec(sql),
    runAsync: async (sql, ...p: Param[]) => raw.prepare(sql).run(...p),
    getAllAsync: async <T>(sql: string, ...p: Param[]) => raw.prepare(sql).all(...p) as T[],
  };
  const db: MigrationDb = {
    ...exec,
    withExclusiveTransactionAsync: async (task) => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        await task(exec);
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  await runMigrations(db, MIGRATIONS);
  for (const o of ['o1', 'o2']) {
    raw
      .prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)')
      .run(o, 'account', T0.toISOString());
  }
  return { raw, db };
}

let n = 0;
const input = (over: Partial<Parameters<typeof enqueue>[1]> = {}) => ({
  id: `id${++n}`,
  ownerId: 'o1',
  kind: 'sankalp_event' as const,
  entityId: `e${n}`,
  groupKey: 'g1',
  dedupKey: `d${n}`,
  payload: { hello: n },
  now: T0.toISOString(),
  ...over,
});

const ok: SendResult = { ok: true };
const transport = (fn: (i: OutboxItem) => SendResult | Promise<SendResult>) => {
  const sent: OutboxItem[] = [];
  const t: OutboxTransport = {
    send: async (i) => {
      sent.push(i);
      return fn(i);
    },
  };
  return { t, sent };
};

test('migration 6 creates the outbox and is idempotent by (owner, dedup key)', async () => {
  const { db } = await setup();
  assert.equal(await enqueue(db, input({ dedupKey: 'same' })), true);
  assert.equal(await enqueue(db, input({ dedupKey: 'same' })), false);
  assert.equal(
    await enqueue(db, input({ dedupKey: 'same', ownerId: 'o2' })),
    true,
    'other owner is separate',
  );
  assert.deepEqual(await outboxCounts(db, 'o1'), { PENDING: 1, SENT: 0, ACTION_REQUIRED: 0 });
});

test('nothing is sent without backup consent', async () => {
  const { db } = await setup();
  await enqueue(db, input());
  const { t, sent } = transport(() => ok);
  const r = await drain(db, { ownerId: 'o1', now: T0, transport: t, backupAllowed: false });
  assert.equal(r.skipped, 'NO_CONSENT');
  assert.equal(sent.length, 0);
  assert.equal((await outboxCounts(db, 'o1')).PENDING, 1);
});

test('sends in order, marks SENT, and never sends another owner rows', async () => {
  const { db } = await setup();
  const a = input({ dedupKey: 'a', groupKey: 'ga' });
  const b = input({ dedupKey: 'b', groupKey: 'gb' });
  const other = input({ dedupKey: 'x', ownerId: 'o2' });
  for (const i of [a, b, other]) await enqueue(db, i);
  const { t, sent } = transport(() => ok);
  const r = await drain(db, { ownerId: 'o1', now: T0, transport: t, backupAllowed: true });
  assert.equal(r.sent, 2);
  assert.deepEqual(
    sent.map((s) => s.dedupKey),
    ['a', 'b'],
  );
  assert.equal((await outboxCounts(db, 'o2')).PENDING, 1, 'other owner untouched');
});

test('transient failure backs off, retries later, then succeeds; replay is a no-op', async () => {
  const { db } = await setup();
  await enqueue(db, input({ dedupKey: 'r' }));
  let fail = true;
  const { t, sent } = transport(() =>
    fail ? { ok: false, failure: 'retry', code: 'NETWORK' } : ok,
  );
  const first = await drain(db, {
    ownerId: 'o1',
    now: T0,
    transport: t,
    backupAllowed: true,
    random: () => 0.5,
  });
  assert.equal(first.retryLater, 1);
  // Not due yet: nothing is sent again immediately.
  const early = await drain(db, { ownerId: 'o1', now: T0, transport: t, backupAllowed: true });
  assert.equal(early.sent + early.retryLater, 0);
  fail = false;
  const later = new Date(T0.getTime() + 10 * 60 * 1000);
  const second = await drain(db, { ownerId: 'o1', now: later, transport: t, backupAllowed: true });
  assert.equal(second.sent, 1);
  assert.equal(sent.length, 2);
  const again = await drain(db, { ownerId: 'o1', now: later, transport: t, backupAllowed: true });
  assert.equal(again.sent, 0, 'SENT rows are not resent');
});

test('a thrown transport error is treated as a retryable network failure', async () => {
  const { db } = await setup();
  await enqueue(db, input());
  const t: OutboxTransport = {
    send: async () => {
      throw new Error('boom');
    },
  };
  const r = await drain(db, { ownerId: 'o1', now: T0, transport: t, backupAllowed: true });
  assert.equal(r.retryLater, 1);
});

test('action failures stop automatic retry; retries exhausted also stops', async () => {
  const { db } = await setup();
  await enqueue(db, input({ dedupKey: 'c', groupKey: 'gc' }));
  const { t } = transport(() => ({ ok: false, failure: 'action', code: 'CONSENT_REQUIRED' }));
  const r = await drain(db, { ownerId: 'o1', now: T0, transport: t, backupAllowed: true });
  assert.equal(r.actionRequired, 1);
  const again = await drain(db, {
    ownerId: 'o1',
    now: new Date(T0.getTime() + 3600_000),
    transport: t,
    backupAllowed: true,
  });
  assert.equal(
    again.sent + again.retryLater + again.actionRequired,
    0,
    'not retried automatically',
  );

  await enqueue(db, input({ dedupKey: 'e', groupKey: 'ge' }));
  const flaky = transport(() => ({ ok: false, failure: 'retry', code: 'NETWORK' }));
  let now = T0;
  for (let i = 0; i < 3; i++) {
    now = new Date(now.getTime() + 24 * 3600_000);
    await drain(db, {
      ownerId: 'o1',
      now,
      transport: flaky.t,
      backupAllowed: true,
      maxAttempts: 3,
      random: () => 0.1,
    });
  }
  const row = (
    await db.getAllAsync<{ status: string; last_error_code: string }>(
      `SELECT status, last_error_code FROM sync_outbox WHERE dedup_key = 'e'`,
    )
  )[0];
  assert.equal(row?.status, 'ACTION_REQUIRED');
  assert.equal(row?.last_error_code, 'RETRIES_EXHAUSTED');
});

test('requeue returns only fixable blocked rows to PENDING; conflicts stay blocked', async () => {
  const { db } = await setup();
  await enqueue(db, input({ dedupKey: 'auth', groupKey: 'g1' }));
  await enqueue(db, input({ dedupKey: 'conf', groupKey: 'g2' }));
  const codes: Record<string, string> = { auth: 'AUTH_REQUIRED', conf: 'CONFLICT' };
  const { t } = transport((i) => ({
    ok: false,
    failure: 'action',
    code: codes[i.dedupKey] ?? 'X',
  }));
  await drain(db, { ownerId: 'o1', now: T0, transport: t, backupAllowed: true });
  await requeueActionRequired(db, 'o1', ['AUTH_REQUIRED', 'CONSENT_REQUIRED'], T0.toISOString());
  assert.deepEqual(await outboxCounts(db, 'o1'), { PENDING: 1, SENT: 0, ACTION_REQUIRED: 1 });
});

test('a failure blocks later rows of the same group but not other groups', async () => {
  const { db } = await setup();
  await enqueue(db, input({ dedupKey: '1', groupKey: 'journey' }));
  await enqueue(db, input({ dedupKey: '2', groupKey: 'journey' }));
  await enqueue(db, input({ dedupKey: '3', groupKey: 'goal' }));
  const { t, sent } = transport((i) =>
    i.dedupKey === '1' ? { ok: false, failure: 'retry', code: 'NETWORK' } : ok,
  );
  await drain(db, { ownerId: 'o1', now: T0, transport: t, backupAllowed: true });
  assert.deepEqual(
    sent.map((s) => s.dedupKey),
    ['1', '3'],
  );
});

test('withdrawing backup discards unsent rows only', async () => {
  const { db } = await setup();
  await enqueue(db, input({ dedupKey: 's' }));
  await enqueue(db, input({ dedupKey: 'p' }));
  const { t } = transport((i) =>
    i.dedupKey === 's' ? ok : { ok: false, failure: 'retry', code: 'NETWORK' },
  );
  await drain(db, { ownerId: 'o1', now: T0, transport: t, backupAllowed: true });
  await discardPending(db, 'o1');
  assert.deepEqual(await outboxCounts(db, 'o1'), { PENDING: 0, SENT: 1, ACTION_REQUIRED: 0 });
});

test('deleting an owner removes its outbox rows', async () => {
  const { raw, db } = await setup();
  await enqueue(db, input());
  raw.prepare(`DELETE FROM local_owners WHERE id = 'o1'`).run();
  assert.deepEqual(await outboxCounts(db, 'o1'), { PENDING: 0, SENT: 0, ACTION_REQUIRED: 0 });
});

// ---- mappers --------------------------------------------------------------------------------
const point = (seq: number, segment_no = 1): LocalPointRow => ({
  id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
  segment_no,
  seq,
  latitude: 27 + seq / 1e5,
  longitude: 77,
  captured_at_ms: Date.UTC(2026, 10, 26, 4, 0, seq),
  accuracy_m: 10,
  quality: 'good',
});

test('batches are bounded, ordered, carry segments once, and are deterministic', () => {
  const pts = Array.from({ length: 450 }, (_, i) => point(i + 1, i < 300 ? 1 : 2)).reverse();
  const segs = [
    { segment_no: 1, break_reason: 'START', started_at: '2026-11-26T04:00:00.000Z' },
    { segment_no: 2, break_reason: 'PAUSE', started_at: '2026-11-26T04:05:00.000Z' },
  ];
  let c = 0;
  const run = () => buildBatches('s1', segs, pts, () => `b${++c}`);
  const batches = run();
  assert.equal(batches.length, 3);
  assert.ok(batches.every((b) => b.points.length <= MAX_BATCH_POINTS));
  assert.equal(batches[0]?.points[0]?.sequence, 1);
  assert.equal(batches.flatMap((b) => b.points).length, 450);
  assert.equal(batches.flatMap((b) => b.segments).length, 2, 'each segment sent once');
  c = 0;
  assert.deepEqual(
    run().map((b) => b.checksum),
    batches.map((b) => b.checksum),
  );
  assert.ok(batches.every((b) => b.checksum.length >= 8));
});

test('only saved journeys can be mapped for backup; manual stays consistent', () => {
  const base: LocalSessionRow = {
    id: 's1',
    name: 'Walk',
    source: 'gps',
    state: 'SAVED_LOCAL',
    started_at: '2026-11-26T04:00:00.000Z',
    ended_at: '2026-11-26T05:00:00.000Z',
    distance_m: 1000,
    active_ms: 3_000_000,
    manual_distance_m: null,
    accepted_count: 10,
    degraded_count: 0,
    rejected_count: 1,
    uncertain: 0,
    completion: 'completed',
    config_version: 1,
    note: null,
    timezone: 'Asia/Kolkata',
  };
  assert.throws(() => sessionToServer('u1', { ...base, state: 'RECORDING' }));
  const s = sessionToServer('u1', base);
  assert.equal(s.user_id, 'u1');
  assert.equal(s.finalized_at, base.ended_at);
  assert.equal('tracking_json' in s, false);
});

test('consent mapping keeps ids stable for server-side idempotency', () => {
  const m = consentToServer('u1', {
    id: 'c1',
    purpose: 'cloud_backup',
    action: 'grant',
    notice_version: 'draft-1',
    source: 'privacy',
    occurred_at: T0.toISOString(),
  });
  assert.equal(m.id, 'c1');
  assert.equal(m.user_id, 'u1');
});
