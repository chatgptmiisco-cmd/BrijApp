import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../storage/migration-list.ts';
import { runMigrations } from '../storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../storage/migrations.ts';
import {
  deleteOwnerData,
  exportForSharing,
  exportOwnerData,
  EXPORT_SCHEMA_VERSION,
  SHARE_TEXT_LIMIT,
} from './local-data.ts';

type Param = string | number | null;
const NOW = '2026-11-27T00:00:00.000Z';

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
    raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run(o, 'guest', NOW);
    raw
      .prepare(
        `INSERT INTO local_consent_events (id, owner_id, purpose, action, notice_version, source, occurred_at)
         VALUES (?, ?, 'cloud_backup', 'grant', 'draft-1', 'test', ?)`,
      )
      .run(`c-${o}`, o, NOW);
    raw
      .prepare(
        `INSERT INTO local_sessions (id, owner_id, name, source, state, started_at, timezone, created_at, updated_at, distance_m, accepted_count)
         VALUES (?, ?, 'Walk', 'gps', 'SAVED_LOCAL', ?, 'Asia/Kolkata', ?, ?, 1200, 2)`,
      )
      .run(`s-${o}`, o, NOW, NOW, NOW);
    raw
      .prepare(`INSERT INTO local_segments (session_id, segment_no, break_reason, started_at) VALUES (?, 1, 'START', ?)`)
      .run(`s-${o}`, NOW);
    for (const seq of [1, 2]) {
      raw
        .prepare(
          `INSERT INTO local_points (id, session_id, segment_no, seq, latitude, longitude, captured_at_ms, accuracy_m, quality)
           VALUES (?, ?, 1, ?, 27.5, 77.6, ?, 8, 'good')`,
        )
        .run(`p-${o}-${seq}`, `s-${o}`, seq, 1000 + seq);
    }
    raw
      .prepare(
        `INSERT INTO sankalp_definitions (id, owner_id, title, kind, unit, target, cadence, timezone, start_date, status, is_jap, created_at, updated_at)
         VALUES (?, ?, 'Jap', 'count', 'jap', 108, 'daily', 'Asia/Kolkata', '2026-11-01', 'active', 1, ?, ?)`,
      )
      .run(`g-${o}`, o, NOW, NOW);
    raw
      .prepare(
        `INSERT INTO sankalp_events (id, goal_id, owner_id, delta, local_date, timezone, occurred_at, provenance)
         VALUES (?, ?, ?, 1, '2026-11-27', 'Asia/Kolkata', ?, 'jap')`,
      )
      .run(`e-${o}`, `g-${o}`, o, NOW);
    raw
      .prepare(
        `INSERT INTO sync_outbox (id, owner_id, kind, entity_id, group_key, dedup_key, payload_json, next_attempt_at, created_at, updated_at)
         VALUES (?, ?, 'sankalp_event', 'x', 'g', ?, '{}', ?, ?, ?)`,
      )
      .run(`ob-${o}`, o, `d-${o}`, NOW, NOW, NOW);
  }
  raw.prepare(`INSERT INTO device_preferences (key, value, updated_at) VALUES ('themeChoice', 'shyam', ?)`).run(NOW);
  return { raw, db };
}

const count = (raw: DatabaseSync, table: string, owner: string, col = 'owner_id') =>
  (raw.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${col} = ?`).get(owner) as { n: number }).n;

test('export contains exactly this owner data and no one else', async () => {
  const { db } = await setup();
  const out = await exportOwnerData(db, 'o1', NOW);
  assert.equal(out.schemaVersion, EXPORT_SCHEMA_VERSION);
  assert.equal(out.owner?.id, 'o1');
  assert.equal(out.journeys.length, 1);
  assert.equal(out.journeys[0]?.id, 's-o1');
  assert.equal(out.journeyPoints.length, 2, 'the journey real recorded points are included');
  assert.equal(out.journeySegments.length, 1);
  assert.deepEqual(out.journeyPhotos, [], 'photo records are part of the export shape (none here)');
  assert.deepEqual([out.listeningHistory, out.passportScans, out.passportVisits], [[], [], []]);
  assert.equal(out.sankalps.length, 1);
  assert.equal(out.sankalpEvents.length, 1);
  assert.equal(out.consentEvents.length, 1);
  const text = JSON.stringify(out);
  assert.ok(!text.includes('o2') && !text.includes('s-o2'), 'nothing from the other owner');
});

test('export is plain JSON and carries no secrets or tokens', async () => {
  const { db } = await setup();
  const text = JSON.stringify(await exportOwnerData(db, 'o1', NOW));
  assert.doesNotThrow(() => JSON.parse(text));
  assert.ok(!/token|password|secret|service_role/i.test(text));
});

test('deleting removes every record of the owner and nothing of anyone else', async () => {
  const { raw, db } = await setup();
  assert.equal(await deleteOwnerData(db, 'o1'), 'DELETED');
  for (const [table, col] of [
    ['local_owners', 'id'],
    ['local_sessions', 'owner_id'],
    ['sankalp_definitions', 'owner_id'],
    ['sankalp_events', 'owner_id'],
    ['local_consent_events', 'owner_id'],
    ['sync_outbox', 'owner_id'],
  ] as const) {
    assert.equal(count(raw, table, 'o1', col), 0, table);
  }
  const n = (sql: string) => (raw.prepare(sql).get() as { n: number }).n;
  assert.equal(n(`SELECT COUNT(*) AS n FROM local_points WHERE session_id = 's-o1'`), 0, 'points cascade');
  assert.equal(n(`SELECT COUNT(*) AS n FROM local_segments WHERE session_id = 's-o1'`), 0);
  // the other owner and the device settings are untouched
  assert.equal(count(raw, 'local_sessions', 'o2'), 1);
  assert.equal(count(raw, 'sankalp_events', 'o2'), 1);
  const theme = raw.prepare(`SELECT value FROM device_preferences WHERE key = 'themeChoice'`).get() as { value: string };
  assert.equal(theme.value, 'shyam');
});

test('deletion is refused while a journey is open and changes nothing', async () => {
  const { raw, db } = await setup();
  raw
    .prepare(
      `INSERT INTO local_sessions (id, owner_id, name, source, state, started_at, timezone, created_at, updated_at)
       VALUES ('open1', 'o1', 'Now', 'gps', 'RECORDING', ?, 'Asia/Kolkata', ?, ?)`,
    )
    .run(NOW, NOW, NOW);
  raw.prepare(`INSERT INTO local_segments (session_id, segment_no, break_reason, started_at) VALUES ('open1', 1, 'START', ?)`).run(NOW);
  assert.equal(await deleteOwnerData(db, 'o1'), 'OPEN_JOURNEY');
  assert.equal(count(raw, 'local_sessions', 'o1'), 2, 'everything is still there');
  assert.equal(count(raw, 'local_owners', 'o1', 'id'), 1);
});

test('deleting an owner twice is harmless and its merge records are removed', async () => {
  const { raw, db } = await setup();
  raw
    .prepare(`INSERT INTO local_merge_journal (id, from_owner_id, to_owner_id, state, started_at) VALUES ('m1', 'o1', 'acct', 'COMPLETED', ?)`)
    .run(NOW);
  assert.equal(await deleteOwnerData(db, 'o1'), 'DELETED');
  assert.equal(await deleteOwnerData(db, 'o1'), 'DELETED');
  const m = raw.prepare(`SELECT COUNT(*) AS n FROM local_merge_journal`).get() as { n: number };
  assert.equal(m.n, 0);
});

test('a small export is shared whole; an oversized one leaves out points and says how many', async () => {
  const { db } = await setup();
  const data = await exportOwnerData(db, 'o1', NOW);
  const small = exportForSharing(data);
  assert.equal(small.pointsOmitted, 0);
  assert.equal(JSON.parse(small.text).journeyPoints.length, 2);

  const hugeNote = 'x'.repeat(SHARE_TEXT_LIMIT + 10);
  const big = exportForSharing({ ...data, journeys: [{ ...(data.journeys[0] as object), note: hugeNote }] });
  assert.equal(big.pointsOmitted, 2);
  const parsed = JSON.parse(big.text);
  assert.equal(parsed.journeyPoints.length, 0);
  assert.equal(parsed.journeyPointsOmitted, 2, 'the omission is stated, never silent');
});
