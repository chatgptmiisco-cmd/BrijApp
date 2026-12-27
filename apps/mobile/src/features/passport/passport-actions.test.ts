import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { listScans, registerScan } from './qr.ts';
import { registerPlaceVisit, type VisitDeps } from './visit-actions.ts';
import { listVisits } from './visits-sql.ts';

type Param = string | number | null;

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
  raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run('o1', 'guest', '2026-12-01');
  return { raw, db };
}

test('a good code is stored as pending once; scanning it again is a duplicate; a bad code stores nothing', async () => {
  const { db } = await setup();
  const code = 'MBQR1:govardhan-01:abcDEF123_-.';
  assert.equal(await registerScan(db, 'o1', code, { id: 's1', now: '2026-12-20T05:00:00.000Z' }), 'saved');
  assert.equal(await registerScan(db, 'o1', ` ${code} `, { id: 's2', now: '2026-12-20T05:01:00.000Z' }), 'duplicate');
  assert.equal(await registerScan(db, 'o1', 'https://evil.example/x', { id: 's3', now: '2026-12-20T05:02:00.000Z' }), 'invalid');
  const scans = await listScans(db, 'o1');
  assert.equal(scans.length, 1);
  assert.equal(scans[0]?.status, 'QR_PENDING');
});

test('a scan never becomes a visit', async () => {
  const { db } = await setup();
  await registerScan(db, 'o1', 'MBQR1:govardhan-01:abcDEF123_-.', { id: 's1', now: '2026-12-20T05:00:00.000Z' });
  assert.equal((await listVisits(db, 'o1')).length, 0);
});

test('"I visited" records a MANUAL visit dated today, keyed to the place, for the active owner', async () => {
  const { raw, db } = await setup();
  const deps: VisitDeps = { ownerId: async () => 'o1', db: async () => db, uuid: () => 'v1', nowIso: () => '2026-12-20T05:00:00.000Z', today: () => '2026-12-20' };
  assert.deepEqual(await registerPlaceVisit(deps, { name: 'Banke Bihari Temple', id: 'vrindavan:banke-bihari' }), { ok: true });
  const [v] = await listVisits(db, 'o1');
  assert.equal(v?.placeName, 'Banke Bihari Temple');
  assert.equal(v?.visitedOn, '2026-12-20');
  assert.equal(v?.placeId, 'vrindavan:banke-bihari');
  assert.equal(raw.prepare("SELECT evidence FROM local_visits WHERE id = 'v1'").get()?.evidence, 'MANUAL');
});

test('"I visited" with no place name is refused rather than stored, and storage errors reject', async () => {
  const { db } = await setup();
  const deps: VisitDeps = { ownerId: async () => 'o1', db: async () => db, uuid: () => 'v2', nowIso: () => 'n', today: () => '2026-12-20' };
  const r = await registerPlaceVisit(deps, { name: '  ', id: 'x' });
  assert.deepEqual(r, { ok: false, issues: ['NAME_REQUIRED'] });
  assert.equal((await listVisits(db, 'o1')).length, 0);
  await assert.rejects(registerPlaceVisit({ ...deps, db: async () => { throw new Error('locked'); } }, { name: 'A', id: 'x' }));
});
