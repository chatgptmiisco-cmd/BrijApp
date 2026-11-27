import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { listScans, parseCheckinQr, saveScan } from './qr.ts';

test('a well-formed code is read, anything else is rejected without being opened', () => {
  assert.deepEqual(parseCheckinQr(' MBQR1:govardhan-01:abcDEF123_-. '), {
    ok: true,
    placeCode: 'govardhan-01',
    token: 'abcDEF123_-.',
  });
  for (const bad of ['https://evil.example/x', 'javascript:alert(1)', 'MBQR2:a:abcdefgh', 'MBQR1:a', 'MBQR1:a:short', 'MBQR1:a b:abcdefgh', 'MBQR1::abcdefgh', 'MBQR1:a:abcdefgh:extra']) {
    assert.equal(parseCheckinQr(bad).ok, false, bad);
  }
  assert.equal(parseCheckinQr('').ok, false);
  assert.equal((parseCheckinQr('x'.repeat(800)) as { reason: string }).reason, 'TOO_LONG');
  assert.equal((parseCheckinQr('https://a.b') as { reason: string }).reason, 'NOT_MERA_BRIJ');
});

test('scans are stored as pending, deduplicated and private to the owner', async () => {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const exec: SqlExecutor = {
    execAsync: async (sql) => void raw.exec(sql),
    runAsync: async (sql, ...p: (string | number | null)[]) => raw.prepare(sql).run(...p),
    getAllAsync: async <T>(sql: string, ...p: (string | number | null)[]) => raw.prepare(sql).all(...p) as T[],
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
    raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run(o, 'guest', '2026-11-27T00:00:00Z');
  }
  const scan = { id: 's1', placeCode: 'p1', token: 'tokentoken', scannedAt: '2026-11-27T00:00:00Z' };
  assert.equal(await saveScan(db, 'o1', scan), 'SAVED');
  assert.equal(await saveScan(db, 'o1', { ...scan, id: 's2' }), 'DUPLICATE');
  const mine = await listScans(db, 'o1');
  assert.equal(mine.length, 1);
  assert.equal(mine[0]?.status, 'QR_PENDING');
  assert.equal((await listScans(db, 'o2')).length, 0);
});
