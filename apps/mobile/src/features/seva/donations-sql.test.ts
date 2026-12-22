import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { addDonation, deleteDonation, formatRupees, listDonations, parseDayMonthYear, parseRupees, totalRupees } from './donations-sql.ts';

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
  for (const o of ['o1', 'o2']) raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run(o, 'guest', 'x');
  return { raw, db: exec };
}

const note = (id: string, rupees: number, day: string) => ({ id, orgId: 'org1', orgName: 'Gaushala Trust', amountRupees: rupees, donatedOn: day, note: null });

test('notes are saved, listed newest day first, totalled and scoped to their owner', async () => {
  const { db } = await setup();
  assert.equal(await addDonation(db, 'o1', note('a', 500, '2026-12-01'), 't'), true);
  assert.equal(await addDonation(db, 'o1', { ...note('b', 1500, '2026-12-10'), note: '  for fodder ' }, 't'), true);
  assert.equal(await addDonation(db, 'o2', note('c', 99, '2026-12-05'), 't'), true);
  const mine = await listDonations(db, 'o1');
  assert.deepEqual(mine.map((d) => d.id), ['b', 'a']);
  assert.equal(mine[0]?.note, 'for fodder');
  assert.equal(totalRupees(mine), 2000);
  assert.equal((await listDonations(db, 'o2')).length, 1);
});

test('the same note is not stored twice, and only the owner can remove it', async () => {
  const { db } = await setup();
  await addDonation(db, 'o1', note('a', 100, '2026-12-01'), 't');
  assert.equal(await addDonation(db, 'o1', note('a', 100, '2026-12-01'), 't'), false);
  assert.equal(await deleteDonation(db, 'o2', 'a'), false);
  assert.equal(await deleteDonation(db, 'o1', 'a'), true);
  assert.equal((await listDonations(db, 'o1')).length, 0);
});

test('the database refuses a zero amount and a malformed day', async () => {
  const { db } = await setup();
  await assert.rejects(addDonation(db, 'o1', note('z', 0, '2026-12-01'), 't'));
  await assert.rejects(addDonation(db, 'o1', note('d', 5, '1-12-2026'), 't'));
});

test('amount and date input is parsed strictly', () => {
  assert.equal(parseRupees('1,500'), 1500);
  assert.equal(parseRupees('₹ 250'), 250);
  assert.equal(parseRupees('0'), null);
  assert.equal(parseRupees('12.5'), null);
  assert.equal(parseRupees('abc'), null);
  assert.equal(parseRupees('1000001'), null);
  assert.equal(parseDayMonthYear('31-12-2026', '2026-12-31'), '2026-12-31');
  assert.equal(parseDayMonthYear('1/2/2026', '2026-12-31'), '2026-02-01');
  assert.equal(parseDayMonthYear('31-02-2026', '2026-12-31'), null);
  assert.equal(parseDayMonthYear('01-01-2027', '2026-12-31'), null, 'a day in the future is refused');
  assert.equal(parseDayMonthYear('nonsense', '2026-12-31'), null);
});

test('rupees use Indian digit grouping', () => {
  assert.equal(formatRupees(500), '₹500');
  assert.equal(formatRupees(1500), '₹1,500');
  assert.equal(formatRupees(1234567), '₹12,34,567');
});
