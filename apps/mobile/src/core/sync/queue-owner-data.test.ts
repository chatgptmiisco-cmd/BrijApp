import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../storage/migration-list.ts';
import { runMigrations } from '../storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../storage/migrations.ts';
import { queueOwnerData } from './queue-owner-data.ts';

type Param = string | number | null;
const NOW = '2026-12-08T10:00:00.000Z';
const OWNER = 'owner-0001-0000';
const USER = 'user-0001-0000';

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
  raw.prepare("INSERT INTO local_owners (id, kind, created_at) VALUES (?, 'account', ?)").run(OWNER, NOW);
  return { raw, db };
}

let n = 0;
const newId = () => `id-${(n += 1).toString().padStart(6, '0')}`;

test('queues consent first, then a manual journey; running again queues nothing new', async () => {
  const { raw, db } = await setup();
  raw
    .prepare(
      `INSERT INTO local_consent_events (id, owner_id, purpose, action, notice_version, source, occurred_at)
       VALUES ('c1', ?, 'cloud_backup', 'grant', 'draft-1', 'prompt', ?)`,
    )
    .run(OWNER, NOW);
  raw
    .prepare(
      `INSERT INTO local_sessions (id, owner_id, name, source, state, started_at, ended_at, manual_distance_m,
         completion, timezone, created_at, updated_at)
       VALUES ('s1', ?, 'Govardhan', 'manual', 'SAVED_LOCAL', '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z',
         21000, 'completed', 'UTC', ?, ?)`,
    )
    .run(OWNER, NOW, NOW);

  const first = await queueOwnerData(db, { ownerId: OWNER, userId: USER, now: NOW, newId });
  assert.equal(first.queued, 2);
  const kinds = raw.prepare('SELECT kind FROM sync_outbox ORDER BY rowid').all() as { kind: string }[];
  assert.deepEqual(kinds.map((k) => k.kind), ['consent_event', 'yatra_session']);
  const payload = JSON.parse((raw.prepare("SELECT payload_json FROM sync_outbox WHERE kind = 'yatra_session'").get() as { payload_json: string }).payload_json);
  assert.equal(payload.user_id, USER);
  assert.equal(payload.source, 'manual');
  assert.equal(payload.manual_distance_m, 21000);

  const again = await queueOwnerData(db, { ownerId: OWNER, userId: USER, now: NOW, newId });
  assert.equal(again.queued, 0);
});

test('a GPS journey queues its points in batches; an open journey is never queued', async () => {
  const { raw, db } = await setup();
  raw
    .prepare(
      `INSERT INTO local_sessions (id, owner_id, name, source, state, started_at, ended_at, distance_m, active_ms,
         accepted_count, completion, timezone, created_at, updated_at)
       VALUES ('g1', ?, 'Parikrama', 'gps', 'SAVED_LOCAL', '2026-11-02T05:00:00.000Z', '2026-11-02T07:00:00.000Z',
         900, 7200000, 3, 'completed', 'Asia/Kolkata', ?, ?)`,
    )
    .run(OWNER, NOW, NOW);
  raw.prepare("INSERT INTO local_segments (session_id, segment_no, break_reason, started_at) VALUES ('g1', 1, 'START', '2026-11-02T05:00:00.000Z')").run();
  for (let i = 1; i <= 3; i += 1) {
    raw
      .prepare(
        `INSERT INTO local_points (id, session_id, segment_no, seq, latitude, longitude, captured_at_ms, accuracy_m, quality)
         VALUES (?, 'g1', 1, ?, 27.5, 77.6, ?, 8, 'good')`,
      )
      .run(`p${i}`, i, 1_762_000_000_000 + i * 1000);
  }
  raw
    .prepare(
      `INSERT INTO local_sessions (id, owner_id, name, source, state, started_at, timezone, created_at, updated_at)
       VALUES ('open1', ?, 'Now', 'gps', 'RECORDING', '2026-12-08T04:00:00.000Z', 'Asia/Kolkata', ?, ?)`,
    )
    .run(OWNER, NOW, NOW);

  const r = await queueOwnerData(db, { ownerId: OWNER, userId: USER, now: NOW, newId });
  assert.equal(r.queued, 2); // the journey row + one batch of three points
  const rows = raw.prepare('SELECT kind, entity_id FROM sync_outbox ORDER BY rowid').all() as { kind: string; entity_id: string }[];
  assert.deepEqual(rows.map((x) => `${x.kind}:${x.entity_id}`), ['yatra_session:g1', 'yatra_batch:g1']);
});
