import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { DatabaseBusyError, serializeDatabase, type RawDb } from './serialized-db.ts';

type Param = string | number | null;
const tick = (ms = 5) => new Promise<void>((r) => setTimeout(r, ms));

function setup(lockTimeoutMs?: number) {
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, label TEXT NOT NULL)');
  const raw: RawDb = {
    execAsync: async (s) => void sql.exec(s),
    runAsync: async (s, ...p: Param[]) => sql.prepare(s).run(...p),
    getAllAsync: async <T>(s: string, ...p: Param[]) => sql.prepare(s).all(...p) as T[],
    getFirstAsync: async <T>(s: string, ...p: Param[]) =>
      (sql.prepare(s).get(...p) as T | undefined) ?? null,
  };
  const db = serializeDatabase(raw, lockTimeoutMs === undefined ? {} : { lockTimeoutMs });
  const labels = () =>
    (sql.prepare('SELECT label FROM t ORDER BY id').all() as { label: string }[]).map((r) => r.label);
  return { db, sql, labels };
}

test('a transaction commits all its statements', async () => {
  const { db, labels } = setup();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('INSERT INTO t (label) VALUES (?)', 'a');
    await txn.runAsync('INSERT INTO t (label) VALUES (?)', 'b');
  });
  assert.deepEqual(labels(), ['a', 'b']);
});

test('a failing transaction rolls back completely and rethrows the original error', async () => {
  const { db, labels } = setup();
  await assert.rejects(
    db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync('INSERT INTO t (label) VALUES (?)', 'a');
      throw new Error('boom');
    }),
    /boom/,
  );
  assert.deepEqual(labels(), []);
});

test('a write from elsewhere cannot slip into an open transaction and be rolled back with it', async () => {
  const { db, labels } = setup();
  const failing = db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('INSERT INTO t (label) VALUES (?)', 'inside');
    await tick(30); // while this transaction is open, another caller writes
    throw new Error('rollback me');
  });
  await tick(5);
  const outside = db.runAsync('INSERT INTO t (label) VALUES (?)', 'outside');
  await assert.rejects(failing, /rollback me/);
  await outside;
  assert.deepEqual(labels(), ['outside'], 'outside write survives; inside write is gone');
});

test('reads during a transaction wait and never see uncommitted rows', async () => {
  const { db } = setup();
  const writer = db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('INSERT INTO t (label) VALUES (?)', 'x');
    await tick(30);
    throw new Error('abort');
  });
  await tick(5);
  const rows = await db.getAllAsync<{ label: string }>('SELECT label FROM t');
  assert.deepEqual(rows, [], 'the uncommitted row is never visible');
  await assert.rejects(writer);
});

test('concurrent transactions and statements run strictly one after another, in order', async () => {
  const { db, labels } = setup();
  const order: string[] = [];
  await Promise.all([
    db.withExclusiveTransactionAsync(async (txn) => {
      order.push('t1-start');
      await txn.runAsync('INSERT INTO t (label) VALUES (?)', '1');
      await tick(10);
      order.push('t1-end');
    }),
    db.withExclusiveTransactionAsync(async (txn) => {
      order.push('t2-start');
      await txn.runAsync('INSERT INTO t (label) VALUES (?)', '2');
      order.push('t2-end');
    }),
    db.runAsync('INSERT INTO t (label) VALUES (?)', '3'),
  ]);
  assert.deepEqual(order, ['t1-start', 't1-end', 't2-start', 't2-end']);
  assert.deepEqual(labels(), ['1', '2', '3']);
});

test('a failed transaction does not poison the queue', async () => {
  const { db, labels } = setup();
  await assert.rejects(db.runAsync('INSERT INTO t (label) VALUES (NULL)'));
  await db.runAsync('INSERT INTO t (label) VALUES (?)', 'ok');
  assert.deepEqual(labels(), ['ok']);
});

test('nested use of the outer db inside a transaction errors instead of freezing', async () => {
  const { db } = setup(60);
  await assert.rejects(
    db.withExclusiveTransactionAsync(async () => {
      await db.runAsync('INSERT INTO t (label) VALUES (?)', 'nested'); // wrong: should use txn
    }),
    DatabaseBusyError,
  );
  // and the database still works afterwards
  const rows = await db.getAllAsync<{ label: string }>('SELECT label FROM t');
  assert.deepEqual(rows, []);
});

test('getFirstAsync returns the row or null', async () => {
  const { db } = setup();
  assert.equal(await db.getFirstAsync('SELECT label FROM t WHERE id = 1'), null);
  await db.runAsync('INSERT INTO t (label) VALUES (?)', 'a');
  const row = await db.getFirstAsync<{ label: string }>('SELECT label FROM t WHERE id = 1');
  assert.equal(row?.label, 'a');
});
