import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { addVisit, deleteVisit, listVisits, validateVisit } from './visits-sql.ts';

type Param = string | number | null;
const TODAY = '2026-11-27';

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
    raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run(o, 'guest', TODAY);
  }
  return { raw, db };
}

const v = (id: string, extra: object = {}) => ({ id, placeName: 'Mansi Ganga', visitedOn: '2026-11-20', note: '', ...extra });

test('validation: name, a real date, not in the future, note length', () => {
  assert.deepEqual(validateVisit(v('a'), TODAY), []);
  assert.deepEqual(validateVisit(v('a', { placeName: '  ' }), TODAY), ['NAME_REQUIRED']);
  assert.deepEqual(validateVisit(v('a', { visitedOn: '2026-02-30' }), TODAY), ['BAD_DATE']);
  assert.deepEqual(validateVisit(v('a', { visitedOn: 'yesterday' }), TODAY), ['BAD_DATE']);
  assert.deepEqual(validateVisit(v('a', { visitedOn: '2026-12-01' }), TODAY), ['FUTURE_DATE']);
  assert.ok(validateVisit(v('a', { note: 'x'.repeat(501) }), TODAY).includes('NOTE_TOO_LONG'));
  assert.deepEqual(validateVisit(v('a', { visitedOn: TODAY }), TODAY), []);
});

test('visits are stored as MANUAL, newest first, private, and deletable only by the owner', async () => {
  const { raw, db } = await setup();
  assert.deepEqual(await addVisit(db, 'o1', v('a', { visitedOn: '2026-11-01' }), 'n1', TODAY), { ok: true });
  assert.deepEqual(await addVisit(db, 'o1', v('b', { visitedOn: '2026-11-20', note: ' darshan ' }), 'n2', TODAY), { ok: true });
  const mine = await listVisits(db, 'o1');
  assert.deepEqual(mine.map((x) => x.id), ['b', 'a']);
  assert.equal(mine[0]?.note, 'darshan');
  assert.equal(mine[1]?.note, null);
  assert.equal(raw.prepare("SELECT evidence FROM local_visits WHERE id = 'a'").get()?.evidence, 'MANUAL');
  assert.equal((await listVisits(db, 'o2')).length, 0);
  assert.equal(await deleteVisit(db, 'o2', 'a'), false);
  assert.equal(await deleteVisit(db, 'o1', 'a'), true);
  assert.equal((await listVisits(db, 'o1')).length, 1);
});

test('an invalid visit is refused and nothing is stored', async () => {
  const { db } = await setup();
  const r = await addVisit(db, 'o1', v('a', { placeName: '' }), 'n', TODAY);
  assert.equal(r.ok, false);
  assert.equal((await listVisits(db, 'o1')).length, 0);
});
