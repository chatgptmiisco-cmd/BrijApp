import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { listRecentListens, MIN_RECORDED_MS, recordListen } from './listening-sql.ts';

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
  }
  return { raw, db };
}

const listen = (id: string, playedMs: number, extra: object = {}) => ({
  id,
  itemId: 'dev-test-tone',
  startedAt: NOW,
  playedMs,
  completed: false,
  isFixture: true,
  ...extra,
});

test('records the time actually played; accidental taps are ignored', async () => {
  const { db } = await setup();
  assert.equal(await recordListen(db, 'o1', listen('a', MIN_RECORDED_MS - 1)), false);
  assert.equal(await recordListen(db, 'o1', listen('b', 12_345.6)), true);
  const rows = await listRecentListens(db, 'o1');
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.playedMs, 12_346);
  assert.equal(rows[0]?.isFixture, true);
});

test('a replayed write is idempotent and history is private to the owner', async () => {
  const { db } = await setup();
  assert.equal(await recordListen(db, 'o1', listen('a', 5000)), true);
  assert.equal(await recordListen(db, 'o1', listen('a', 5000)), false);
  assert.equal((await listRecentListens(db, 'o1')).length, 1);
  assert.equal((await listRecentListens(db, 'o2')).length, 0);
});

test('deleting an owner removes their history', async () => {
  const { raw, db } = await setup();
  await recordListen(db, 'o1', listen('a', 5000));
  raw.prepare('DELETE FROM local_owners WHERE id = ?').run('o1');
  assert.equal((await listRecentListens(db, 'o1')).length, 0);
});
