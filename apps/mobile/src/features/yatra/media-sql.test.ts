import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import {
  addPhoto,
  isSafePhotoFileName,
  listPhotos,
  MAX_PHOTOS_PER_JOURNEY,
  photoFileNames,
  removePhoto,
  type PhotoRecord,
} from './media-sql.ts';
import { deleteSaved } from './yatra-persistence.ts';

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
    raw
      .prepare(
        `INSERT INTO local_sessions (id, owner_id, name, source, state, started_at, timezone, created_at, updated_at)
         VALUES (?, ?, 'Walk', 'gps', 'SAVED_LOCAL', ?, 'Asia/Kolkata', ?, ?)`,
      )
      .run(`s-${o}`, o, NOW, NOW, NOW);
  }
  raw
    .prepare(
      `INSERT INTO local_sessions (id, owner_id, name, source, state, started_at, timezone, created_at, updated_at)
       VALUES ('open1', 'o1', 'Open', 'gps', 'RECORDING', ?, 'Asia/Kolkata', ?, ?)`,
    )
    .run(NOW, NOW, NOW);
  return { raw, db };
}

const photo = (n: number, sessionId = 's-o1'): PhotoRecord => ({
  id: `ph${n}`,
  sessionId,
  fileName: `img-${n}.jpg`,
  width: 1200,
  height: 900,
  bytes: 150_000,
  createdAt: `2026-11-27T00:00:${String(n).padStart(2, '0')}.000Z`,
});

test('a photo is added to a saved journey and listed in order', async () => {
  const { db } = await setup();
  assert.deepEqual(await addPhoto(db, 'o1', photo(1)), { ok: true });
  assert.deepEqual(await addPhoto(db, 'o1', photo(2)), { ok: true });
  const list = await listPhotos(db, 'o1', 's-o1');
  assert.deepEqual(list.map((p) => p.fileName), ['img-1.jpg', 'img-2.jpg']);
});

test('photos can only be added to the owner own SAVED journeys', async () => {
  const { db } = await setup();
  assert.deepEqual(await addPhoto(db, 'o1', photo(1, 'open1')), { ok: false, reason: 'NO_SUCH_JOURNEY' }, 'not while recording');
  assert.deepEqual(await addPhoto(db, 'o1', photo(2, 's-o2')), { ok: false, reason: 'NO_SUCH_JOURNEY' }, 'not another owner journey');
  assert.deepEqual(await addPhoto(db, 'o1', photo(3, 'missing')), { ok: false, reason: 'NO_SUCH_JOURNEY' });
});

test('at most 12 photos per journey', async () => {
  const { db } = await setup();
  for (let i = 1; i <= MAX_PHOTOS_PER_JOURNEY; i++) assert.deepEqual(await addPhoto(db, 'o1', photo(i)), { ok: true });
  assert.deepEqual(await addPhoto(db, 'o1', photo(99)), { ok: false, reason: 'LIMIT' });
  assert.equal((await listPhotos(db, 'o1', 's-o1')).length, MAX_PHOTOS_PER_JOURNEY);
});

test('file names can never carry a path (traversal is rejected in code and by the database)', async () => {
  const { raw, db } = await setup();
  for (const bad of ['../x.jpg', 'a/b.jpg', 'a\\b.jpg', '', 'x'.repeat(101), '..']) {
    assert.equal(isSafePhotoFileName(bad), false, bad);
    assert.deepEqual(await addPhoto(db, 'o1', { ...photo(1), fileName: bad }), { ok: false, reason: 'BAD_FILE' }, bad);
  }
  assert.throws(() =>
    raw
      .prepare(`INSERT INTO local_media (id, owner_id, session_id, file_name, width, height, created_at) VALUES ('x', 'o1', 's-o1', '../evil.jpg', 1, 1, ?)`)
      .run(NOW),
  );
});

test('removing returns the file name for cleanup; another owner cannot remove or see it', async () => {
  const { db } = await setup();
  await addPhoto(db, 'o1', photo(1));
  assert.equal(await removePhoto(db, 'o2', 'ph1'), null, 'not theirs');
  assert.deepEqual(await listPhotos(db, 'o2', 's-o1'), [], 'not visible to them');
  assert.equal(await removePhoto(db, 'o1', 'ph1'), 'img-1.jpg');
  assert.equal(await removePhoto(db, 'o1', 'ph1'), null, 'already removed');
});

test('deleting a journey deletes its photo records; the file names are available beforehand for cleanup', async () => {
  const { raw, db } = await setup();
  await addPhoto(db, 'o1', photo(1));
  await addPhoto(db, 'o1', photo(2));
  assert.deepEqual((await photoFileNames(db, 'o1', 's-o1')).sort(), ['img-1.jpg', 'img-2.jpg']);
  assert.equal(await deleteSaved(db, 'o1', 's-o1'), true);
  const n = (raw.prepare('SELECT COUNT(*) AS n FROM local_media').get() as { n: number }).n;
  assert.equal(n, 0, 'records cascade with the journey');
});
