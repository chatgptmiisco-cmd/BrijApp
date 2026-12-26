import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from './migration-list.ts';
import {
  checksumOf,
  MigrationError,
  planMigrations,
  runMigrations,
  validateMigrationList,
  type Migration,
  type MigrationDb,
  type SqlExecutor,
} from './migrations.ts';

type Param = string | number | null;

/** Adapts Node's real SQLite engine to the interface expo-sqlite satisfies. */
function nodeDb(): MigrationDb & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const exec: SqlExecutor = {
    execAsync: async (sql) => {
      raw.exec(sql);
    },
    runAsync: async (sql, ...params: Param[]) => raw.prepare(sql).run(...params),
    getAllAsync: async <T>(sql: string, ...params: Param[]) =>
      raw.prepare(sql).all(...params) as T[],
  };
  return {
    raw,
    ...exec,
    withExclusiveTransactionAsync: async (task) => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        await task(exec);
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

const tables = (db: DatabaseSync) =>
  (
    db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[]
  )
    .map((r) => r.name)
    .sort();

test('shipped migration list is valid', () => {
  assert.doesNotThrow(() => validateMigrationList(MIGRATIONS));
});

test('empty database migrates to latest and records history', async () => {
  const db = nodeDb();
  const result = await runMigrations(db, MIGRATIONS, () => new Date('2026-11-26T00:00:00Z'));
  assert.deepEqual(
    result.appliedNow,
    MIGRATIONS.map((m) => m.version),
  );
  assert.equal(result.currentVersion, MIGRATIONS.length);
  assert.deepEqual(tables(db.raw), [
    'device_preferences',
    'local_bhajan_jobs',
    'local_bhajans',
    'local_choices',
    'local_consent_events',
    'local_content',
    'local_donations',
    'local_listens',
    'local_media',
    'local_merge_journal',
    'local_notifications',
    'local_owners',
    'local_points',
    'local_preferences',
    'local_qr_scans',
    'local_segments',
    'local_sessions',
    'local_visits',
    'presence_daily',
    'sankalp_definitions',
    'sankalp_events',
    'schema_migrations',
    'sync_outbox',
  ]);
  const row = db.raw.prepare('SELECT * FROM schema_migrations WHERE version = 1').get() as {
    checksum: string;
    applied_at: string;
  };
  assert.equal(row.checksum, checksumOf(MIGRATIONS[0]!.sql));
  assert.equal(row.applied_at, '2026-11-26T00:00:00.000Z');
});

test('running again is a no-op (idempotent restart)', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS);
  const second = await runMigrations(db, MIGRATIONS);
  assert.deepEqual(second.appliedNow, []);
  assert.equal(second.currentVersion, MIGRATIONS.length);
});

test('only new migrations run when the app ships an upgrade', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS);
  const upgraded: Migration[] = [
    ...MIGRATIONS,
    {
      version: MIGRATIONS.length + 1,
      name: 'add_probe',
      sql: 'CREATE TABLE probe (id TEXT PRIMARY KEY);',
    },
  ];
  const result = await runMigrations(db, upgraded);
  assert.deepEqual(result.appliedNow, [MIGRATIONS.length + 1]);
  assert.ok(tables(db.raw).includes('probe'));
});

test('an edited, already-applied migration is rejected', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS);
  const tampered = [{ ...MIGRATIONS[0]!, sql: MIGRATIONS[0]!.sql + '\n-- edited' }];
  await assert.rejects(runMigrations(db, tampered), (e: unknown) => {
    assert.ok(e instanceof MigrationError);
    assert.equal(e.code, 'CHECKSUM_MISMATCH');
    return true;
  });
});

test('a database newer than the app is refused, not downgraded', async () => {
  const db = nodeDb();
  const newer: Migration[] = [
    ...MIGRATIONS,
    { version: MIGRATIONS.length + 1, name: 'future', sql: 'CREATE TABLE future (id TEXT);' },
  ];
  await runMigrations(db, newer);
  await assert.rejects(runMigrations(db, MIGRATIONS), (e: unknown) => {
    assert.ok(e instanceof MigrationError);
    assert.equal(e.code, 'DATABASE_NEWER_THAN_APP');
    return true;
  });
  assert.ok(tables(db.raw).includes('future'), 'newer data must be left untouched');
});

test('a failing migration is rolled back atomically and not recorded', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS);
  const broken: Migration[] = [
    ...MIGRATIONS,
    {
      version: MIGRATIONS.length + 1,
      name: 'half_applied',
      sql: 'CREATE TABLE should_not_exist (id TEXT); INSERT INTO table_that_is_missing VALUES (1);',
    },
  ];
  await assert.rejects(runMigrations(db, broken), (e: unknown) => {
    assert.ok(e instanceof MigrationError);
    assert.equal(e.code, 'MIGRATION_FAILED');
    return true;
  });
  assert.ok(!tables(db.raw).includes('should_not_exist'), 'partial DDL must be rolled back');
  const count = db.raw.prepare('SELECT count(*) AS n FROM schema_migrations').get() as {
    n: number;
  };
  assert.equal(count.n, MIGRATIONS.length, 'failed migration must not be recorded');

  // and the app can still recover on the next launch once the migration is fixed
  const fixed: Migration[] = [
    ...MIGRATIONS,
    {
      version: MIGRATIONS.length + 1,
      name: 'half_applied',
      sql: 'CREATE TABLE should_not_exist (id TEXT);',
    },
  ];
  const retry = await runMigrations(db, fixed);
  assert.deepEqual(retry.appliedNow, [MIGRATIONS.length + 1]);
});

test('planner rejects gaps and non-contiguous versions', () => {
  assert.throws(
    () => validateMigrationList([{ version: 2, name: 'a', sql: 'SELECT 1;' }]),
    MigrationError,
  );
  assert.throws(
    () =>
      validateMigrationList([
        { version: 1, name: 'a', sql: 'SELECT 1;' },
        { version: 2, name: 'a', sql: 'SELECT 1;' },
      ]),
    MigrationError,
  );
  assert.throws(
    () => planMigrations(MIGRATIONS, [{ version: 2, name: 'x', checksum: 'x' }]), // gap: no version 1
    MigrationError,
  );
});

test('foundation schema enforces owner kind and cascades preference deletion', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS);
  const now = '2026-11-26T00:00:00.000Z';

  assert.throws(() =>
    db.raw
      .prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)')
      .run('o0', 'admin', now),
  );

  db.raw
    .prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)')
    .run('guest-1', 'guest', now);
  db.raw
    .prepare('INSERT INTO local_preferences (owner_id, key, value, updated_at) VALUES (?, ?, ?, ?)')
    .run('guest-1', 'locale', 'hi', now);

  // preference for a non-existent owner must be rejected (foreign key)
  assert.throws(() =>
    db.raw
      .prepare(
        'INSERT INTO local_preferences (owner_id, key, value, updated_at) VALUES (?, ?, ?, ?)',
      )
      .run('ghost', 'locale', 'hi', now),
  );

  db.raw.prepare('DELETE FROM local_owners WHERE id = ?').run('guest-1');
  const left = db.raw.prepare('SELECT count(*) AS n FROM local_preferences').get() as { n: number };
  assert.equal(left.n, 0, 'removing an owner must remove their private preferences');
});

test('consent ledger is append-only for content but sync state may advance', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS);
  const now = '2026-11-26T00:00:00.000Z';
  db.raw
    .prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)')
    .run('o1', 'guest', now);
  db.raw
    .prepare(
      'INSERT INTO local_consent_events (id, owner_id, purpose, action, notice_version, source, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run('e1', 'o1', 'analytics', 'grant', 'v1', 'settings', now);

  assert.throws(() =>
    db.raw.prepare("UPDATE local_consent_events SET action = 'withdraw' WHERE id = 'e1'").run(),
  );
  assert.throws(() =>
    db.raw.prepare("UPDATE local_consent_events SET purpose = 'marketing' WHERE id = 'e1'").run(),
  );
  assert.doesNotThrow(() =>
    db.raw.prepare("UPDATE local_consent_events SET sync_state = 'SYNCED' WHERE id = 'e1'").run(),
  );
  // unknown purposes and actions are rejected by the schema itself
  assert.throws(() =>
    db.raw
      .prepare(
        'INSERT INTO local_consent_events (id, owner_id, purpose, action, notice_version, source, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run('e2', 'o1', 'ad_targeting', 'grant', 'v1', 'settings', now),
  );
  // deleting the owner removes their consent events (account/data deletion)
  db.raw.prepare('DELETE FROM local_owners WHERE id = ?').run('o1');
  const left = db.raw.prepare('SELECT count(*) AS n FROM local_consent_events').get() as {
    n: number;
  };
  assert.equal(left.n, 0);
});

test('merge journal allows one row per owner pair and rejects self-merge', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS);
  const ins = db.raw.prepare(
    'INSERT INTO local_merge_journal (id, from_owner_id, to_owner_id, state, started_at) VALUES (?, ?, ?, ?, ?)',
  );
  ins.run('m1', 'guest-1', 'acct-1', 'STARTED', '2026-11-26T00:00:00Z');
  assert.throws(
    () => ins.run('m2', 'guest-1', 'acct-1', 'STARTED', '2026-11-26T00:00:01Z'),
    'repeat merge',
  );
  assert.throws(
    () => ins.run('m3', 'guest-1', 'guest-1', 'STARTED', '2026-11-26T00:00:02Z'),
    'self merge',
  );
});

test('sankalp ledger: append-only, cascade delete, duplicate-source guard, nonzero deltas', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS);
  const now = '2026-11-26T00:00:00.000Z';
  db.raw
    .prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)')
    .run('o1', 'guest', now);
  db.raw
    .prepare(
      `INSERT INTO sankalp_definitions (id, owner_id, title, kind, unit, target, cadence, timezone, start_date, created_at, updated_at)
       VALUES ('g1', 'o1', 'Naam jap', 'count', 'jap', 108, 'daily', 'Asia/Kolkata', '2026-11-26', ?, ?)`,
    )
    .run(now, now);
  const ins = db.raw.prepare(
    `INSERT INTO sankalp_events (id, goal_id, owner_id, delta, local_date, timezone, occurred_at, provenance, source_type, source_id)
     VALUES (?, 'g1', 'o1', ?, '2026-11-26', 'Asia/Kolkata', ?, 'jap', ?, ?)`,
  );
  ins.run('e1', 1, now, null, null);
  ins.run('e2', 1, now, null, null); // NULL sources never collide: many taps are fine
  assert.throws(() => ins.run('e3', 0, now, null, null), 'zero delta rejected');
  // a linked source (e.g. one Yatra) can credit a goal exactly once
  ins.run('e4', 1, now, 'yatra', 'session-1');
  assert.throws(() => ins.run('e5', 1, now, 'yatra', 'session-1'), 'same source twice rejected');

  assert.throws(() => db.raw.prepare("UPDATE sankalp_events SET delta = 99 WHERE id = 'e1'").run());
  assert.doesNotThrow(() =>
    db.raw.prepare("UPDATE sankalp_events SET sync_state = 'SYNCED' WHERE id = 'e1'").run(),
  );
  const sum = db.raw.prepare('SELECT SUM(delta) AS s FROM sankalp_events').get() as { s: number };
  assert.equal(sum.s, 3);

  assert.throws(() =>
    db.raw
      .prepare(
        `INSERT INTO sankalp_definitions (id, owner_id, title, kind, unit, target, cadence, timezone, start_date, created_at, updated_at)
         VALUES ('bad', 'o1', 'x', 'count', 'u', 0, 'daily', 'UTC', '2026-11-26', ?, ?)`,
      )
      .run(now, now),
  );

  db.raw.prepare("DELETE FROM sankalp_definitions WHERE id = 'g1'").run();
  const left = db.raw.prepare('SELECT count(*) AS n FROM sankalp_events').get() as { n: number };
  assert.equal(left.n, 0, 'deleting a goal removes its private events');
});

test('v16 keeps existing consent history, accepts bhajan_ai, stays append-only, and adds the job table', async () => {
  const db = nodeDb();
  await runMigrations(db, MIGRATIONS.slice(0, 15), () => new Date('2026-12-09T00:00:00Z'));
  db.raw.exec(`INSERT INTO local_owners (id, kind, created_at) VALUES ('o1', 'account', 'x');
    INSERT INTO local_consent_events (id, owner_id, purpose, action, notice_version, source, occurred_at)
    VALUES ('c1', 'o1', 'analytics', 'grant', 'draft-1', 'settings', '2026-12-01T00:00:00Z');`);
  assert.throws(() => db.raw.exec(`INSERT INTO local_consent_events (id, owner_id, purpose, action, notice_version, source, occurred_at)
    VALUES ('c0', 'o1', 'bhajan_ai', 'grant', 'draft-1', 'x', 't')`), 'v15 must not accept bhajan_ai');
  await runMigrations(db, MIGRATIONS, () => new Date('2026-12-10T00:00:00Z'));
  const kept = db.raw.prepare("SELECT id, purpose, sync_state FROM local_consent_events").all();
  assert.deepEqual(kept.map((r) => ({ ...r })), [{ id: 'c1', purpose: 'analytics', sync_state: 'LOCAL_ONLY' }]);
  db.raw.exec(`INSERT INTO local_consent_events (id, owner_id, purpose, action, notice_version, source, occurred_at)
    VALUES ('c2', 'o1', 'bhajan_ai', 'grant', 'draft-1', 'bhajan_studio', '2026-12-10T00:00:00Z')`);
  assert.throws(() => db.raw.exec("UPDATE local_consent_events SET action = 'withdraw' WHERE id = 'c2'"), /append-only/);
  assert.throws(() => db.raw.exec("INSERT INTO local_consent_events (id, owner_id, purpose, action, notice_version, source, occurred_at) VALUES ('c3','o1','bogus','grant','v','s','t')"));
  db.raw.exec(`INSERT INTO local_bhajans (id, owner_id, title, file_name, duration_ms, source, created_at, updated_at) VALUES ('b1','o1','t','b1.m4a',1000,'recorded','x','x');
    INSERT INTO local_bhajan_jobs (id, owner_id, bhajan_id, mode, idempotency_key, phase, created_at, updated_at) VALUES ('j1','o1','b1','own_voice','key-12345678','UPLOADING','x','x');`);
  assert.throws(() => db.raw.exec("INSERT INTO local_bhajan_jobs (id, owner_id, bhajan_id, mode, idempotency_key, phase, created_at, updated_at) VALUES ('j2','o1','b1','bogus','key-12345678','UPLOADING','x','x')"));
  db.raw.exec("DELETE FROM local_bhajans WHERE id = 'b1'");
  assert.equal(db.raw.prepare('SELECT count(*) AS n FROM local_bhajan_jobs').get()?.n, 0, 'jobs go with their bhajan');
});
