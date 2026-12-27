import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { clearInbox, groupByDay, loadInbox, persistRead, withRead, type InboxDeps } from './inbox-actions.ts';
import { listNotifications, logNotification } from './notifications-sql.ts';

type Param = string | number | null;
const NOON_IST = Date.parse('2026-12-20T06:30:00.000Z'); // 12:00 on 20 Dec in Asia/Kolkata

async function setup() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const exec: SqlExecutor = {
    execAsync: async (sql) => void raw.exec(sql),
    runAsync: async (sql, ...p: Param[]) => raw.prepare(sql).run(...p),
    getAllAsync: async <T>(sql: string, ...p: Param[]) => raw.prepare(sql).all(...p) as T[],
  };
  const db: MigrationDb = { ...exec, withExclusiveTransactionAsync: async (task) => void (await task(exec)) };
  await runMigrations(db, MIGRATIONS);
  for (const o of ['o1', 'o2']) raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run(o, 'guest', '2026-12-01');
  const warnings: string[] = [];
  const deps: InboxDeps = { ownerId: async () => 'o1', db: async () => db, timeZone: () => 'Asia/Kolkata', nowMs: () => NOON_IST, warn: (m) => void warnings.push(m) };
  return { db, deps, warnings };
}

test('loads only the active owner log, newest first, with the device-local day', async () => {
  const { db, deps } = await setup();
  await logNotification(db, 'o1', { id: 'a', title: 'Earlier', body: '', route: null }, '2026-12-19T05:00:00.000Z');
  await logNotification(db, 'o1', { id: 'b', title: 'Today', body: 'b', route: '/yatra' }, '2026-12-20T05:00:00.000Z');
  await logNotification(db, 'o2', { id: 'c', title: 'Not mine', body: '', route: null }, '2026-12-20T05:30:00.000Z');
  const snap = await loadInbox(deps);
  assert.equal(snap.ownerId, 'o1');
  assert.equal(snap.today, '2026-12-20');
  assert.deepEqual(snap.items.map((n) => n.id), ['b', 'a']);
  const { todays, earlier } = groupByDay(snap.items, snap.today, 'Asia/Kolkata');
  assert.deepEqual(todays.map((n) => n.id), ['b']);
  assert.deepEqual(earlier.map((n) => n.id), ['a']);
});

test('until today is known everything is earlier; the day boundary follows the device zone, not UTC', async () => {
  const { db, deps } = await setup();
  // 19:00 UTC on 19 Dec is 00:30 on 20 Dec in India: already "today" there.
  await logNotification(db, 'o1', { id: 'late', title: 'Late', body: '', route: null }, '2026-12-19T19:00:00.000Z');
  const { items } = await loadInbox(deps);
  assert.equal(groupByDay(items, null, 'Asia/Kolkata').todays.length, 0);
  assert.equal(groupByDay(items, '2026-12-20', 'Asia/Kolkata').todays.length, 1);
  assert.equal(groupByDay(items, '2026-12-20', 'UTC').todays.length, 0);
});

test('opening marks read optimistically and persists it once; read items are not rewritten', async () => {
  const { db, deps } = await setup();
  await logNotification(db, 'o1', { id: 'a', title: 'A', body: '', route: null }, '2026-12-20T05:00:00.000Z');
  const { items } = await loadInbox(deps);
  const list = withRead(items, 'a');
  assert.equal(list?.[0]?.read, true);
  assert.equal(items[0]?.read, false); // original not mutated
  assert.equal(withRead(null, 'a'), null);
  await persistRead(deps, 'o1', items[0]!);
  assert.equal((await listNotifications(db, 'o1'))[0]?.read, true);
});

test('a failed read-mark is logged and swallowed; a failed clear returns false, a good clear empties only this owner', async () => {
  const { db, deps, warnings } = await setup();
  await logNotification(db, 'o1', { id: 'a', title: 'A', body: '', route: null }, '2026-12-20T05:00:00.000Z');
  await logNotification(db, 'o2', { id: 'b', title: 'B', body: '', route: null }, '2026-12-20T05:00:00.000Z');
  const broken: InboxDeps = { ...deps, db: async () => { throw new Error('locked'); } };
  const item = (await loadInbox(deps)).items[0]!;
  await persistRead(broken, 'o1', item);
  assert.equal(await clearInbox(broken, 'o1'), false);
  assert.equal(warnings.length, 2);
  assert.equal(await clearInbox(deps, 'o1'), true);
  assert.equal((await listNotifications(db, 'o1')).length, 0);
  assert.equal((await listNotifications(db, 'o2')).length, 1);
});
