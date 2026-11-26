import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { OutboxItem } from './outbox.ts';
import {
  createCloudTransport,
  type CloudClient,
  type CloudResponse,
} from './supabase-transport.ts';

const item = (kind: OutboxItem['kind'], payload: unknown = { id: 'x' }): OutboxItem => ({
  id: 'i',
  ownerId: 'o',
  kind,
  entityId: 'e',
  groupKey: 'g',
  dedupKey: 'd',
  payload,
  attempts: 0,
});

function fake(response: CloudResponse | Error) {
  const calls: { fn: string; args: unknown }[] = [];
  const settle = () =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response);
  const client: CloudClient = {
    from: (table) => ({
      upsert: (row, options) => {
        calls.push({ fn: `upsert:${table}`, args: { row, options } });
        return settle();
      },
    }),
    rpc: (fn, args) => {
      calls.push({ fn: `rpc:${fn}`, args });
      return settle();
    },
  };
  return { client, calls };
}

test('events are upserted idempotently into the right tables', async () => {
  const { client, calls } = fake({ error: null, status: 201 });
  const t = createCloudTransport(client);
  assert.deepEqual(await t.send(item('consent_event')), { ok: true });
  await t.send(item('sankalp_event'));
  await t.send(item('sankalp_definition'));
  await t.send(item('yatra_session'));
  assert.deepEqual(
    calls.map((c) => c.fn),
    [
      'upsert:consent_events',
      'upsert:sankalp_events',
      'upsert:sankalp_definitions',
      'upsert:yatra_sessions',
    ],
  );
  const opts = calls.map(
    (c) => (c.args as { options: { ignoreDuplicates: boolean } }).options.ignoreDuplicates,
  );
  assert.deepEqual(
    opts,
    [true, true, false, true],
    'definitions may update; ledgers never overwrite',
  );
});

test('batches go through the idempotent RPC with stable ids', async () => {
  const { client, calls } = fake({ error: null, status: 200 });
  const payload = { sessionId: 's', batchId: 'b', checksum: 'cccccccc', segments: [], points: [] };
  await createCloudTransport(client).send(item('yatra_batch', payload));
  assert.equal(calls[0]?.fn, 'rpc:upload_yatra_batch');
  assert.deepEqual(calls[0]?.args, {
    p_session_id: 's',
    p_batch_id: 'b',
    p_checksum: 'cccccccc',
    p_segments: [],
    p_points: [],
  });
});

test('failures are classified: network/5xx retry; auth, RLS and conflict need action', async () => {
  const run = async (r: CloudResponse | Error) =>
    createCloudTransport(fake(r).client).send(item('sankalp_event'));
  assert.deepEqual(await run(new Error('offline')), {
    ok: false,
    failure: 'retry',
    code: 'NETWORK',
  });
  assert.deepEqual(await run({ error: { message: 'x' }, status: 0 }), {
    ok: false,
    failure: 'retry',
    code: 'NETWORK',
  });
  assert.deepEqual(await run({ error: { message: 'x' }, status: 503 }), {
    ok: false,
    failure: 'retry',
    code: 'HTTP_503',
  });
  assert.deepEqual(
    await run({ error: { code: 'PGRST301', message: 'JWT expired' }, status: 401 }),
    {
      ok: false,
      failure: 'action',
      code: 'AUTH_REQUIRED',
    },
  );
  assert.deepEqual(
    await run({
      error: { code: '42501', message: 'new row violates row-level security policy' },
      status: 403,
    }),
    { ok: false, failure: 'action', code: 'FORBIDDEN' },
  );
  assert.deepEqual(
    await run({ error: { code: '23505', message: 'BATCH_CONFLICT' }, status: 409 }),
    {
      ok: false,
      failure: 'action',
      code: 'CONFLICT',
    },
  );
});
