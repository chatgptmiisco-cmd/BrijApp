import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { generateWalk } from '@mera-braj/tracking-core';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import {
  ActiveSessionExistsError,
  applyBatch,
  applyEvent,
  countPoints,
  createGpsSession,
  createManualSession,
  deleteSaved,
  discardSession,
  finishSession,
  getOpenSession,
  getSession,
  lifetimeStats,
  listSaved,
} from './yatra-persistence.ts';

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
  for (const o of ['o1', 'o2']) {
    raw
      .prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)')
      .run(o, 'guest', NOW);
  }
  return { raw, db };
}

const start = (db: MigrationDb, id = 's1', ownerId = 'o1') =>
  createGpsSession(db, {
    id,
    ownerId,
    name: 'Parikrama',
    routeRef: null,
    timezone: 'Asia/Kolkata',
    now: NOW,
  });

async function recording(db: MigrationDb, id = 's1') {
  await start(db, id);
  await applyEvent(db, 'o1', id, 'READY', NOW);
}

test('YAT-01: only one open journey per owner; a different owner is independent', async () => {
  const { db } = await setup();
  await start(db, 's1', 'o1');
  await assert.rejects(start(db, 's2', 'o1'), ActiveSessionExistsError);
  await start(db, 's3', 'o2'); // another owner is unaffected
  assert.equal((await getOpenSession(db, 'o1'))?.id, 's1');
});

test('a saved journey frees the slot for the next one', async () => {
  const { db } = await setup();
  await recording(db);
  await finishSession(db, 'o1', 's1', 'completed', NOW);
  await start(db, 's2'); // no longer blocked
  assert.equal((await getOpenSession(db, 'o1'))?.id, 's2');
});

test('points and their summary are stored together; rejected fixes are never kept', async () => {
  const { db, raw } = await setup();
  await recording(db);
  const walk = generateWalk({ seed: 5, distanceM: 400 });
  const bad = { ...walk[1]!, id: 'bad-lat', latitude: 120 };
  const r = await applyBatch(db, 'o1', 's1', [...walk, bad], NOW);
  assert.equal(r.applied, true);
  assert.equal(r.rejected, 1);
  assert.equal(await countPoints(db, 's1'), walk.length);
  const row = (await getSession(db, 'o1', 's1'))!;
  assert.equal(row.acceptedCount, walk.length);
  assert.ok(row.distanceM > 350 && row.distanceM < 450, `distance ${row.distanceM}`);
  const stored = raw
    .prepare("SELECT COUNT(*) AS n FROM local_points WHERE id = 'bad-lat'")
    .get() as { n: number };
  assert.equal(stored.n, 0, 'an invalid coordinate is never retained');
});

test('GPS-T04: a failure mid-batch rolls back completely (no half-saved batch)', async () => {
  const { db, raw } = await setup();
  await recording(db);
  const first = generateWalk({ seed: 9, distanceM: 200 });
  await applyBatch(db, 'o1', 's1', first, NOW);
  const before = (await getSession(db, 'o1', 's1'))!;
  const pointsBefore = await countPoints(db, 's1');

  // sabotage: a trigger that fails on a specific later point, as a disk/constraint error would
  raw.exec(`CREATE TRIGGER boom BEFORE INSERT ON local_points WHEN NEW.id = 'explode'
            BEGIN SELECT RAISE(ABORT, 'disk full'); END;`);
  const next = generateWalk({
    seed: 9,
    distanceM: 400,
    startMs: first.at(-1)!.timestampMs + 5000,
  }).map((f, i) => ({ ...f, id: i === 3 ? 'explode' : `n-${i}` }));
  await assert.rejects(applyBatch(db, 'o1', 's1', next, NOW));

  const after = (await getSession(db, 'o1', 's1'))!;
  assert.equal(await countPoints(db, 's1'), pointsBefore, 'no partial points');
  assert.equal(after.distanceM, before.distanceM, 'summary matches the points that exist');
  assert.equal(after.acceptedCount, before.acceptedCount);
});

test('GPS-T05: restart mid-walk — a fresh runtime continues from the stored snapshot', async () => {
  const { db } = await setup();
  await recording(db);
  const walk = generateWalk({ seed: 21, distanceM: 1200 });
  const cut = Math.floor(walk.length / 2);
  await applyBatch(db, 'o1', 's1', walk.slice(0, cut), NOW);
  // (process dies here; a brand-new runtime only has the database)
  await applyBatch(db, 'o1', 's1', walk.slice(cut), NOW);
  const split = (await getSession(db, 'o1', 's1'))!;

  const { db: db2 } = await setup();
  await recording(db2);
  await applyBatch(db2, 'o1', 's1', walk, NOW);
  const whole = (await getSession(db2, 'o1', 's1'))!;
  assert.ok(Math.abs(split.distanceM - whole.distanceM) < 1e-6);
  assert.equal(split.acceptedCount, whole.acceptedCount);
});

test('redelivered fixes after a restart create no duplicate points or distance', async () => {
  const { db } = await setup();
  await recording(db);
  const walk = generateWalk({ seed: 4, distanceM: 300 });
  await applyBatch(db, 'o1', 's1', walk, NOW);
  const once = (await getSession(db, 'o1', 's1'))!;
  await applyBatch(db, 'o1', 's1', walk, NOW); // same fixes delivered again
  const twice = (await getSession(db, 'o1', 's1'))!;
  assert.equal(await countPoints(db, 's1'), walk.length);
  assert.equal(twice.distanceM, once.distanceM);
});

test('fixes that arrive after a pause, stop or finish are ignored and not retained (GPS-T10)', async () => {
  const { db } = await setup();
  await recording(db);
  const walk = generateWalk({ seed: 6, distanceM: 200 });
  await applyBatch(db, 'o1', 's1', walk.slice(0, 5), NOW);
  await applyEvent(db, 'o1', 's1', 'PAUSE', NOW);
  const late = await applyBatch(db, 'o1', 's1', walk.slice(5, 8), NOW);
  assert.equal(late.applied, false);
  assert.equal(await countPoints(db, 's1'), 5);
  await finishSession(db, 'o1', 's1', 'completed', NOW);
  const afterFinish = await applyBatch(db, 'o1', 's1', walk.slice(8), NOW);
  assert.equal(afterFinish.applied, false);
  assert.equal(await countPoints(db, 's1'), 5);
});

test('GPS-T06: pause then resume starts a new segment — the walk while paused is never connected', async () => {
  const { db, raw } = await setup();
  await recording(db);
  const walk = generateWalk({ seed: 2, distanceM: 300 });
  await applyBatch(db, 'o1', 's1', walk.slice(0, 10), NOW);
  const beforePause = (await getSession(db, 'o1', 's1'))!.distanceM;
  await applyEvent(db, 'o1', 's1', 'PAUSE', NOW);
  await applyEvent(db, 'o1', 's1', 'RESUME', NOW);
  // resume 1 km away, 40 minutes later (e.g. the user rode somewhere while paused)
  const far = {
    ...walk[10]!,
    id: 'far',
    latitude: walk[10]!.latitude + 0.009,
    timestampMs: walk[10]!.timestampMs + 40 * 60_000,
  };
  await applyBatch(db, 'o1', 's1', [far], NOW);
  const row = (await getSession(db, 'o1', 's1'))!;
  assert.equal(row.distanceM, beforePause, 'no connecting distance across the pause');
  assert.equal(row.segmentNo, 2);
  const segs = raw
    .prepare('SELECT segment_no, break_reason FROM local_segments ORDER BY segment_no')
    .all();
  assert.deepEqual(
    segs.map((s) => (s as { break_reason: string }).break_reason),
    ['START', 'PAUSE'],
  );
  assert.equal(row.uncertain, false, 'a deliberate pause is not uncertainty');
});

test('an interruption is recorded as such and marks the journey uncertain (GPS-T07)', async () => {
  const { db } = await setup();
  await recording(db);
  await applyBatch(db, 'o1', 's1', generateWalk({ seed: 8, distanceM: 100 }), NOW);
  assert.equal(await applyEvent(db, 'o1', 's1', 'INTERRUPT', NOW), 'INTERRUPTED');
  const row = (await getSession(db, 'o1', 's1'))!;
  assert.equal(row.uncertain, true);
  assert.equal(row.segmentNo, 2);
  assert.equal(await applyEvent(db, 'o1', 's1', 'RESUME', NOW), 'RECORDING');
});

test('illegal events are rejected without changing anything', async () => {
  const { db } = await setup();
  await start(db); // still PREPARING
  await assert.rejects(applyEvent(db, 'o1', 's1', 'PAUSE', NOW));
  assert.equal((await getSession(db, 'o1', 's1'))!.state, 'PREPARING');
});

test('finishing keeps every point, labels completion, and is idempotent (crash during finish)', async () => {
  const { db } = await setup();
  await recording(db);
  await applyBatch(db, 'o1', 's1', generateWalk({ seed: 3, distanceM: 250 }), NOW);
  const points = await countPoints(db, 's1');
  await finishSession(db, 'o1', 's1', 'partial', NOW);
  await finishSession(db, 'o1', 's1', 'completed', '2027-01-01T00:00:00.000Z'); // repeat must not rewrite
  const row = (await getSession(db, 'o1', 's1'))!;
  assert.equal(row.state, 'SAVED_LOCAL');
  assert.equal(row.completion, 'partial');
  assert.equal(row.endedAt, NOW);
  assert.equal(await countPoints(db, 's1'), points);
});

test('discard removes the journey and all its points; a finished journey cannot be discarded', async () => {
  const { db } = await setup();
  await recording(db);
  await applyBatch(db, 'o1', 's1', generateWalk({ seed: 1, distanceM: 150 }), NOW);
  assert.equal(await discardSession(db, 'o1', 's1'), true);
  assert.equal(await getSession(db, 'o1', 's1'), null);
  assert.equal(await countPoints(db, 's1'), 0);

  await recording(db, 's2');
  await finishSession(db, 'o1', 's2', 'completed', NOW);
  assert.equal(await discardSession(db, 'o1', 's2'), false);
});

test('a failed start (empty PREPARING) can be cleaned up', async () => {
  const { db } = await setup();
  await start(db);
  assert.equal(await discardSession(db, 'o1', 's1'), true);
  assert.equal(await getOpenSession(db, 'o1'), null);
});

test('YAT-08/YAT-09: manual journeys are labelled manual, never GPS, and totals stay separate', async () => {
  const { db } = await setup();
  await createManualSession(db, {
    id: 'm1',
    ownerId: 'o1',
    name: 'Parikrama 2019',
    startedAt: '2019-03-01T00:00:00.000Z',
    distanceKm: 21,
    completion: 'completed',
    note: null,
    timezone: 'Asia/Kolkata',
    now: NOW,
  });
  await recording(db);
  await applyBatch(db, 'o1', 's1', generateWalk({ seed: 7, distanceM: 600 }), NOW);
  await finishSession(db, 'o1', 's1', 'completed', NOW);

  const stats = await lifetimeStats(db, 'o1');
  assert.equal(stats.savedCount, 2);
  assert.equal(stats.completedCount, 2);
  assert.equal(stats.manualDistanceM, 21000);
  assert.ok(stats.gpsDistanceM > 500 && stats.gpsDistanceM < 700);
  const manual = (await getSession(db, 'o1', 'm1'))!;
  assert.equal(manual.source, 'manual');
  assert.equal(manual.acceptedCount, 0);
  assert.equal(await countPoints(db, 'm1'), 0, 'a manual journey never has a GPS trace');
});

test("deleted and other owners' journeys are never counted or visible", async () => {
  const { db } = await setup();
  await createManualSession(db, {
    id: 'm1',
    ownerId: 'o1',
    name: 'A',
    startedAt: '2020-01-01T00:00:00.000Z',
    distanceKm: 5,
    completion: 'completed',
    note: null,
    timezone: 'UTC',
    now: NOW,
  });
  await createManualSession(db, {
    id: 'm2',
    ownerId: 'o2',
    name: 'B',
    startedAt: '2020-01-01T00:00:00.000Z',
    distanceKm: 9,
    completion: 'completed',
    note: null,
    timezone: 'UTC',
    now: NOW,
  });
  assert.equal((await lifetimeStats(db, 'o1')).savedCount, 1);
  assert.equal((await listSaved(db, 'o1')).length, 1);
  assert.equal(await getSession(db, 'o1', 'm2'), null, 'owner 1 cannot read owner 2');
  assert.equal(await deleteSaved(db, 'o1', 'm2'), false, 'nor delete it');
  assert.equal(await deleteSaved(db, 'o1', 'm1'), true);
  assert.equal((await lifetimeStats(db, 'o1')).savedCount, 0);
});

test('schema: a manual journey cannot be saved with GPS aggregates or as an open session', async () => {
  const { raw } = await setup();
  const ins = (sql: string) => () => raw.exec(sql);
  const base = `INSERT INTO local_sessions (id, owner_id, name, source, state, started_at, timezone, created_at, updated_at,`;
  assert.throws(
    ins(
      `${base} manual_distance_m, distance_m) VALUES ('x1','o1','n','manual','SAVED_LOCAL','${NOW}','UTC','${NOW}','${NOW}', 10, 5)`,
    ),
  );
  assert.throws(
    ins(
      `${base} manual_distance_m) VALUES ('x2','o1','n','manual','RECORDING','${NOW}','UTC','${NOW}','${NOW}', 10)`,
    ),
  );
  assert.throws(
    ins(
      `${base} manual_distance_m) VALUES ('x3','o1','n','gps','RECORDING','${NOW}','UTC','${NOW}','${NOW}', 10)`,
    ),
  );
});
