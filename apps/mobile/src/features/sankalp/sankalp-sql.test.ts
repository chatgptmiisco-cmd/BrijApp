import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import {
  runMigrations,
  type MigrationDb,
  type SqlExecutor,
} from '../../core/storage/migrations.ts';
import { SQL_DAILY_TOTALS, SQL_LAST_UNDOABLE, SQL_UPDATE_GOAL } from './sankalp-sql.ts';

type Param = string | number | null;

async function freshDb(): Promise<DatabaseSync> {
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
  const now = '2026-11-26T00:00:00.000Z';
  raw
    .prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)')
    .run('o1', 'guest', now);
  raw
    .prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)')
    .run('o2', 'guest', now);
  for (const [gid, owner] of [
    ['g1', 'o1'],
    ['g2', 'o2'],
  ] as const) {
    raw
      .prepare(
        `INSERT INTO sankalp_definitions (id, owner_id, title, kind, unit, target, cadence, timezone, start_date, created_at, updated_at)
         VALUES (?, ?, 'Jap', 'count', 'jap', 108, 'daily', 'Asia/Kolkata', '2026-11-01', ?, ?)`,
      )
      .run(gid, owner, now, now);
  }
  return raw;
}

function add(
  raw: DatabaseSync,
  id: string,
  goal: string,
  owner: string,
  delta: number,
  date: string,
  at: string,
  correctionOf: string | null = null,
) {
  raw
    .prepare(
      `INSERT INTO sankalp_events (id, goal_id, owner_id, delta, local_date, timezone, occurred_at, provenance, correction_of)
       VALUES (?, ?, ?, ?, ?, 'Asia/Kolkata', ?, ?, ?)`,
    )
    .run(id, goal, owner, delta, date, at, correctionOf ? 'correction' : 'jap', correctionOf);
}

test('SAN-T02: rapid taps, undo and duplicate undo resolve to the exact ledger total', async () => {
  const raw = await freshDb();
  const day = '2026-11-26';
  for (let i = 0; i < 10; i++) add(raw, `t${i}`, 'g1', 'o1', 1, day, `2026-11-26T05:00:0${i}Z`);

  // undo the latest entry twice: each undo must target a DIFFERENT, still-uncorrected entry
  const first = raw.prepare(SQL_LAST_UNDOABLE).get('o1', 'g1', day) as {
    id: string;
    delta: number;
  };
  assert.equal(first.id, 't9');
  add(raw, 'u1', 'g1', 'o1', -first.delta, day, '2026-11-26T05:01:00Z', first.id);
  const second = raw.prepare(SQL_LAST_UNDOABLE).get('o1', 'g1', day) as { id: string };
  assert.equal(second.id, 't8', 'an already-corrected entry must not be undone again');
  add(raw, 'u2', 'g1', 'o1', -1, day, '2026-11-26T05:01:01Z', second.id);

  const total = raw
    .prepare('SELECT SUM(delta) AS s FROM sankalp_events WHERE goal_id = ?')
    .get('g1') as { s: number };
  assert.equal(total.s, 8);
});

test('nothing to undo on an empty day or once every entry is corrected (cannot go below zero)', async () => {
  const raw = await freshDb();
  const day = '2026-11-26';
  assert.equal(raw.prepare(SQL_LAST_UNDOABLE).get('o1', 'g1', day), undefined);
  add(raw, 'a', 'g1', 'o1', 1, day, '2026-11-26T05:00:00Z');
  add(raw, 'c', 'g1', 'o1', -1, day, '2026-11-26T05:00:01Z', 'a');
  assert.equal(raw.prepare(SQL_LAST_UNDOABLE).get('o1', 'g1', day), undefined);
});

test('undo only considers the requested day, goal and owner', async () => {
  const raw = await freshDb();
  add(raw, 'y', 'g1', 'o1', 1, '2026-11-25', '2026-11-25T05:00:00Z');
  add(raw, 'o2e', 'g2', 'o2', 1, '2026-11-26', '2026-11-26T05:00:00Z');
  assert.equal(raw.prepare(SQL_LAST_UNDOABLE).get('o1', 'g1', '2026-11-26'), undefined);
  assert.equal(
    raw.prepare(SQL_LAST_UNDOABLE).get('o1', 'g2', '2026-11-26'),
    undefined,
    'other goal',
  );
  assert.equal(raw.prepare(SQL_LAST_UNDOABLE).get('o1', 'g1', '2026-11-25') !== undefined, true);
});

test('daily totals sum per local date, include corrections and stay inside the range and owner', async () => {
  const raw = await freshDb();
  add(raw, 'a', 'g1', 'o1', 50, '2026-11-24', '2026-11-24T05:00:00Z');
  add(raw, 'b', 'g1', 'o1', 108, '2026-11-26', '2026-11-26T05:00:00Z');
  add(raw, 'c', 'g1', 'o1', -8, '2026-11-26', '2026-11-26T06:00:00Z', 'b');
  add(raw, 'd', 'g1', 'o1', 7, '2026-12-02', '2026-12-02T05:00:00Z'); // outside range
  add(raw, 'e', 'g2', 'o2', 999, '2026-11-26', '2026-11-26T05:00:00Z'); // another owner's goal
  const rows = raw.prepare(SQL_DAILY_TOTALS).all('o1', 'g1', '2026-11-01', '2026-11-30') as {
    local_date: string;
    s: number;
  }[];
  assert.deepEqual(Object.fromEntries(rows.map((r) => [r.local_date, r.s])), {
    '2026-11-24': 50,
    '2026-11-26': 100,
  });
  // another owner cannot read these rows even with the right goal id
  assert.equal(
    (raw.prepare(SQL_DAILY_TOTALS).all('o2', 'g1', '2026-11-01', '2026-11-30') as unknown[]).length,
    0,
  );
});

test('editing a goal changes only title and target, only for its owner, never an archived goal', async () => {
  const raw = await freshDb();
  for (const o of ['o1', 'o2']) {
    raw.prepare('INSERT OR IGNORE INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run(o, 'guest', 'x');
  }
  const ins = raw.prepare(
    `INSERT INTO sankalp_definitions (id, owner_id, title, kind, unit, target, cadence, timezone, start_date, status, is_jap, created_at, updated_at)
     VALUES (?, 'o1', 'Old', 'count', 'times', 5, 'daily', 'Asia/Kolkata', '2026-11-01', ?, 0, 'x', 'x')`,
  );
  ins.run('eg1', 'active');
  ins.run('eg2', 'archived');
  const run = (owner: string, id: string) =>
    raw.prepare(SQL_UPDATE_GOAL).run('New', 9, 'later', owner, id).changes;
  assert.equal(run('o2', 'eg1'), 0, 'another owner cannot edit');
  assert.equal(run('o1', 'eg2'), 0, 'an archived goal cannot be edited');
  assert.equal(run('o1', 'eg1'), 1);
  const row = raw.prepare('SELECT title, target, kind, cadence, version FROM sankalp_definitions WHERE id = ?').get('eg1') as {
    title: string; target: number; kind: string; cadence: string; version: number;
  };
  assert.deepEqual([row.title, row.target, row.kind, row.cadence], ['New', 9, 'count', 'daily']);
  assert.equal(row.version, 2);
});
