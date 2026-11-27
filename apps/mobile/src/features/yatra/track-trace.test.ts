import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { generateWalk } from '@mera-braj/tracking-core';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import { loadTrace, projectTrace, type Trace } from './track-trace.ts';
import { applyBatch, applyEvent, createGpsSession } from './yatra-persistence.ts';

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
  return db;
}

async function recordedWalk(db: MigrationDb, distanceM: number) {
  await createGpsSession(db, {
    id: 's1',
    ownerId: 'o1',
    name: 'Parikrama',
    routeRef: null,
    timezone: 'Asia/Kolkata',
    now: NOW,
  });
  await applyEvent(db, 'o1', 's1', 'READY', NOW);
  const walk = generateWalk({ seed: 3, distanceM });
  await applyBatch(db, 'o1', 's1', walk, NOW);
  return walk;
}

test('loads exactly the stored points of the owner, in order, as one segment', async () => {
  const db = await setup();
  const walk = await recordedWalk(db, 300);
  const trace = await loadTrace(db, 'o1', 's1');
  assert.equal(trace.pointCount, walk.length);
  assert.equal(trace.segments.length, 1);
  assert.equal(trace.segments[0]?.length, walk.length);
  assert.equal(trace.segments[0]?.[0]?.lat, walk[0]?.latitude);
});

test('another owner can never read the journey trace', async () => {
  const db = await setup();
  await recordedWalk(db, 300);
  const trace = await loadTrace(db, 'o2', 's1');
  assert.equal(trace.pointCount, 0);
  assert.deepEqual(trace.segments, []);
});

test('long journeys are thinned but keep first and last point and never exceed the budget by much', async () => {
  const db = await setup();
  const walk = await recordedWalk(db, 4000);
  assert.ok(walk.length > 300, `walk has ${walk.length} points`);
  const trace = await loadTrace(db, 'o1', 's1', 100);
  const pts = trace.segments[0] ?? [];
  assert.ok(pts.length <= 101 + 1, `thinned to ${pts.length}`);
  assert.equal(pts[0]?.lat, walk[0]?.latitude);
  assert.equal(pts.at(-1)?.lat, walk.at(-1)?.latitude);
  assert.equal(trace.pointCount, walk.length, 'pointCount is the real total');
});

test('segments are never joined: a break produces two separate lists', async () => {
  const db = await setup();
  await recordedWalk(db, 200);
  // a second segment, as after a pause
  const raw = db as unknown as { runAsync: SqlExecutor['runAsync'] };
  await raw.runAsync(
    `INSERT INTO local_segments (session_id, segment_no, break_reason, started_at) VALUES ('s1', 2, 'PAUSE', ?)`,
    NOW,
  );
  await raw.runAsync(
    `INSERT INTO local_points (id, session_id, segment_no, seq, latitude, longitude, captured_at_ms, accuracy_m, quality)
     VALUES ('x1', 's1', 2, 100000, 27.5, 77.6, 1, 5, 'good'), ('x2', 's1', 2, 100001, 27.5002, 77.6, 2, 5, 'good')`,
  );
  const trace = await loadTrace(db, 'o1', 's1');
  assert.equal(trace.segments.length, 2);
  assert.equal(trace.segments[1]?.length, 2);
});

const trace = (...segments: [number, number][][]): Trace => ({
  segments: segments.map((s) => s.map(([lat, lon]) => ({ lat, lon }))),
  pointCount: segments.flat().length,
});

test('projection fits the box with padding, north is up and the aspect is preserved', () => {
  const t = trace([
    [27.0, 77.0],
    [27.001, 77.0], // 111 m north
    [27.001, 77.001], // ~99 m east
  ]);
  const p = projectTrace(t, 300, 200, 20);
  const pts = p.segments.flat();
  for (const pt of pts) {
    assert.ok(pt.x >= 20 - 0.01 && pt.x <= 280 + 0.01, `x ${pt.x}`);
    assert.ok(pt.y >= 20 - 0.01 && pt.y <= 180 + 0.01, `y ${pt.y}`);
  }
  const [a, b, c] = pts;
  assert.ok(b!.y < a!.y, 'moving north goes up the screen');
  assert.ok(c!.x > b!.x, 'moving east goes right');
  const dy = a!.y - b!.y; // ~111 m
  const dx = c!.x - b!.x; // ~99 m
  assert.ok(Math.abs(dy / dx - 111.32 / (111.32 * Math.cos((27.0005 * Math.PI) / 180))) < 0.02);
});

test('empty and single-point traces are safe; a stationary cluster is not magnified', () => {
  assert.deepEqual(projectTrace({ segments: [], pointCount: 0 }, 300, 200, 20), {
    segments: [],
    first: null,
    last: null,
  });
  const one = projectTrace(trace([[27.0, 77.0]]), 300, 200, 20);
  assert.equal(one.first?.x, 150);
  assert.equal(one.first?.y, 100);
  // GPS jitter of about 1 m must not be blown up to fill the whole box
  const still = projectTrace(
    trace([
      [27.0, 77.0],
      [27.000009, 77.000009],
    ]),
    300,
    200,
    20,
  );
  const d = Math.hypot(still.segments[0]![1]!.x - still.segments[0]![0]!.x, still.segments[0]![1]!.y - still.segments[0]![0]!.y);
  assert.ok(d < 30, `jitter drawn ${d}px long`);
});

test('first and last markers follow recording order across segments', () => {
  const p = projectTrace(
    trace(
      [
        [27.0, 77.0],
        [27.001, 77.0],
      ],
      [
        [27.002, 77.002],
        [27.003, 77.002],
      ],
    ),
    300,
    200,
    20,
  );
  assert.equal(p.segments.length, 2);
  assert.deepEqual(p.first, p.segments[0]![0]);
  assert.deepEqual(p.last, p.segments[1]![1]);
});
