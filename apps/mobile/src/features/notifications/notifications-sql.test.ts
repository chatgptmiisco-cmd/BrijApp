import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { clearNotifications, listNotifications, logNotification, markNotificationRead } from './notifications-sql.ts';

type Param = string | number | null;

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
    raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run(o, 'guest', '2026-12-01');
  }
  return { raw, db };
}

test('a notification is logged once, newest first, scoped to its owner', async () => {
  const { db } = await setup();
  await logNotification(db, 'o1', { id: 'n1', title: 'Your parikrama is moving', body: '2.1 km so far', route: '/yatra' }, '2026-12-01T09:00:00Z');
  await logNotification(db, 'o1', { id: 'n2', title: 'Daily naam jap reminder', body: '42 more to go', route: null }, '2026-12-01T10:00:00Z');
  const mine = await listNotifications(db, 'o1');
  assert.deepEqual(mine.map((x) => x.id), ['n2', 'n1']);
  assert.equal(mine[0]?.read, false);
  assert.equal(mine[1]?.route, '/yatra');
  assert.equal((await listNotifications(db, 'o2')).length, 0);
});

test('logging the same notification id twice (delivered, then tapped) stores one row', async () => {
  const { db } = await setup();
  await logNotification(db, 'o1', { id: 'n1', title: 'First', body: 'a', route: null }, '2026-12-01T09:00:00Z');
  await logNotification(db, 'o1', { id: 'n1', title: 'First', body: 'a', route: null }, '2026-12-01T09:00:05Z');
  assert.equal((await listNotifications(db, 'o1')).length, 1);
});

test('a notification with no usable title is never stored', async () => {
  const { db } = await setup();
  await logNotification(db, 'o1', { id: 'n1', title: '  ', body: 'a', route: null }, '2026-12-01T09:00:00Z');
  assert.equal((await listNotifications(db, 'o1')).length, 0);
});

test('marking read and clearing only ever touch the calling owner\u2019s rows', async () => {
  const { db } = await setup();
  await logNotification(db, 'o1', { id: 'n1', title: 'Mine', body: '', route: null }, '2026-12-01T09:00:00Z');
  await logNotification(db, 'o2', { id: 'n2', title: 'Theirs', body: '', route: null }, '2026-12-01T09:00:00Z');
  await markNotificationRead(db, 'o2', 'n1');
  assert.equal((await listNotifications(db, 'o1'))[0]?.read, false);
  await markNotificationRead(db, 'o1', 'n1');
  assert.equal((await listNotifications(db, 'o1'))[0]?.read, true);
  await clearNotifications(db, 'o1');
  assert.equal((await listNotifications(db, 'o1')).length, 0);
  assert.equal((await listNotifications(db, 'o2')).length, 1);
});
