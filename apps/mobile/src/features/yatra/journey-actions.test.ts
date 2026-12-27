import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { checkManualJourney, deleteJourney, saveManualJourney, saveReviewedJourney, type JourneyActionDeps } from './journey-actions.ts';
import { listSaved } from './yatra-persistence.ts';

type Param = string | number | null;
const NOW = '2026-11-26T00:00:00.000Z';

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
  raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run('o1', 'guest', NOW);
  let n = 0;
  const deps: JourneyActionDeps = { ownerId: async () => 'o1', db: async () => db, nowIso: () => NOW, uuid: () => `id-${++n}` };
  return { raw, db, deps };
}

const TODAY = '2026-11-26';

test('manual journey validation reports which field is wrong, and accepts a good entry', () => {
  assert.deepEqual(checkManualJourney({ day: '1', month: '11', year: '2026', distance: '4.5', today: TODAY }), { ok: true, date: '2026-11-01', km: 4.5 });
  const bad = checkManualJourney({ day: '31', month: '2', year: '2026', distance: 'abc', today: TODAY });
  assert.deepEqual(bad, { ok: false, dateInvalid: true, distanceInvalid: true });
  const future = checkManualJourney({ day: '1', month: '1', year: '2030', distance: '3', today: TODAY });
  assert.deepEqual(future, { ok: false, dateInvalid: true, distanceInvalid: false });
});

test('a manual journey is stored as entered (UTC midnight, rounded metres) and afterSave runs once', async () => {
  const { db, deps } = await setup();
  let after = 0;
  await saveManualJourney({ ...deps, afterSave: async () => void after++ }, { date: '2026-11-01', km: 4.5 }, { name: '  ', note: ' darshan ', completion: 'completed', defaultName: 'My journey' });
  const saved = await listSaved(db, 'o1');
  assert.equal(saved.length, 1);
  assert.equal(saved[0]?.name, 'My journey');
  assert.equal(saved[0]?.id, 'id-1');
  assert.equal(saved[0]?.startedAt, '2026-11-01T00:00:00.000Z');
  assert.equal(saved[0]?.manualDistanceM, 4500);
  assert.equal(saved[0]?.note, 'darshan');
  assert.equal(after, 1);
});

test('review-and-save finishes the recorder first, then stores trimmed meta, and only reports completion when completed', async () => {
  const { db, deps } = await setup();
  await saveManualJourney({ ...deps, afterSave: async () => undefined }, { date: '2026-11-01', km: 2 }, { name: 'Old', note: '', completion: 'partial', defaultName: 'x' });
  const open = { id: 'id-1', name: 'Old' };
  const calls: string[] = [];
  const mk = () => ({
    ...deps,
    finish: async () => void calls.push('finish'),
    onCompleted: () => void calls.push('completed'),
    afterSave: async () => void calls.push('after'),
  });
  await saveReviewedJourney(mk(), open, { name: ' New ', note: '  ', completion: 'completed' });
  assert.deepEqual(calls, ['finish', 'completed', 'after']);
  let row = (await listSaved(db, 'o1'))[0];
  assert.equal(row?.name, 'New');
  assert.equal(row?.completion, 'completed');
  assert.equal(row?.note, null);
  calls.length = 0;
  await saveReviewedJourney(mk(), open, { name: '', note: 'n', completion: 'partial' });
  assert.deepEqual(calls, ['finish', 'after']);
  row = (await listSaved(db, 'o1'))[0];
  assert.equal(row?.name, 'Old'); // blank name keeps the existing one
  assert.equal(row?.note, 'n');
});

test('a failing recorder stops the save before anything is written', async () => {
  const { db, deps } = await setup();
  await saveManualJourney({ ...deps, afterSave: async () => undefined }, { date: '2026-11-01', km: 2 }, { name: 'Keep', note: '', completion: 'partial', defaultName: 'x' });
  await assert.rejects(
    saveReviewedJourney({ ...deps, finish: async () => { throw new Error('boom'); }, onCompleted: () => undefined, afterSave: async () => undefined }, { id: 'id-1', name: 'Keep' }, { name: 'Changed', note: '', completion: 'completed' }),
  );
  assert.equal((await listSaved(db, 'o1'))[0]?.name, 'Keep');
});

test('deleting a journey removes it, collects photo files first, deletes them only when a record went', async () => {
  const { raw, db, deps } = await setup();
  await saveManualJourney({ ...deps, afterSave: async () => undefined }, { date: '2026-11-01', km: 2 }, { name: 'A', note: '', completion: 'completed', defaultName: 'x' });
  const cols = raw.prepare("SELECT name FROM pragma_table_info('local_media')").all() as { name: string }[];
  assert.ok(cols.some((c) => c.name === 'file_name'));
  raw
    .prepare("INSERT INTO local_media (id, owner_id, session_id, file_name, width, height, created_at) VALUES ('m1','o1','id-1','a.jpg',10,10,?)")
    .run(NOW);
  const removed: string[][] = [];
  let after = 0;
  const d = { ...deps, deletePhotoFiles: (_o: string, f: readonly string[]) => void removed.push([...f]), afterDelete: async () => void after++ };
  await deleteJourney(d, 'id-1');
  assert.equal((await listSaved(db, 'o1')).length, 0);
  assert.deepEqual(removed, [['a.jpg']]);
  assert.equal(after, 1);
  await deleteJourney(d, 'id-1'); // already gone: no second file sweep
  assert.deepEqual(removed, [['a.jpg']]);
});
