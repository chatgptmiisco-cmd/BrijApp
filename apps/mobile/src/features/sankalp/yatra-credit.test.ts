import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../../core/storage/migration-list.ts';
import { runMigrations } from '../../core/storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../../core/storage/migrations.ts';
import {
  applyEvent,
  createGpsSession,
  createManualSession,
  deleteSaved,
  finishSession,
  getSession,
} from '../yatra/yatra-persistence.ts';
import { SQL_DAILY_TOTALS } from './sankalp-sql.ts';
import {
  creditJourneyInTxn,
  deterministicUuid,
  isCreditEligible,
} from './yatra-credit.ts';

type Param = string | number | null;
const NOW = '2026-11-26T06:00:00.000Z';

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
  }
  return { raw, db };
}

function addGoal(
  raw: DatabaseSync,
  id: string,
  opts: { owner?: string; status?: string; link?: 'yatra' | null; cadence?: string } = {},
) {
  raw
    .prepare(
      `INSERT INTO sankalp_definitions
        (id, owner_id, title, kind, unit, target, cadence, timezone, start_date, status, is_jap, credit_source, created_at, updated_at)
       VALUES (?, ?, 'Walks', 'count', 'journeys', 21, ?, 'Asia/Kolkata', '2026-11-01', ?, 0, ?, ?, ?)`,
    )
    .run(id, opts.owner ?? 'o1', opts.cadence ?? 'once', opts.status ?? 'active', opts.link === undefined ? 'yatra' : opts.link, NOW, NOW);
}

async function recordedJourney(db: MigrationDb, id: string, ownerId = 'o1') {
  await createGpsSession(db, { id, ownerId, name: id, routeRef: null, timezone: 'Asia/Kolkata', now: NOW });
  await applyEvent(db, ownerId, id, 'READY', NOW);
}

const total = (raw: DatabaseSync, goalId: string) =>
  (raw.prepare(SQL_DAILY_TOTALS).all('o1', goalId, '2000-01-01', '2100-01-01') as { s: number }[]).reduce(
    (a, r) => a + r.s,
    0,
  );
const events = (raw: DatabaseSync, goalId: string) =>
  raw.prepare('SELECT delta, provenance, source_type FROM sankalp_events WHERE goal_id = ? ORDER BY rowid').all(goalId) as {
    delta: number;
    provenance: string;
    source_type: string;
  }[];

test('a completed GPS journey credits a linked active goal exactly once, atomically with the save', async () => {
  const { raw, db } = await setup();
  addGoal(raw, 'g1');
  await recordedJourney(db, 'j1');
  await finishSession(db, 'o1', 'j1', 'completed', NOW);
  assert.equal(total(raw, 'g1'), 1);
  assert.deepEqual(events(raw, 'g1').map((e) => [e.delta, e.provenance, e.source_type]), [[1, 'auto', 'yatra']]);
  assert.equal((await getSession(db, 'o1', 'j1'))?.state, 'SAVED_LOCAL');
});

test('saving again, crash recovery and direct re-credit never create a second event', async () => {
  const { raw, db } = await setup();
  addGoal(raw, 'g1');
  await recordedJourney(db, 'j1');
  await finishSession(db, 'o1', 'j1', 'completed', NOW);
  await finishSession(db, 'o1', 'j1', 'completed', NOW); // already saved: no-op
  await db.withExclusiveTransactionAsync(async (txn) => {
    const again = await creditJourneyInTxn(txn, 'o1', { id: 'j1', source: 'gps', completion: 'completed' }, NOW);
    assert.equal(again, 0, 'already credited');
  });
  assert.equal(total(raw, 'g1'), 1);
});

test('only completed GPS journeys are eligible: manual, partial and abandoned never credit', async () => {
  const { raw, db } = await setup();
  addGoal(raw, 'g1');
  assert.equal(isCreditEligible({ id: 'x', source: 'manual', completion: 'completed' }), false);
  await recordedJourney(db, 'p1');
  await finishSession(db, 'o1', 'p1', 'partial', NOW);
  await recordedJourney(db, 'a1');
  await finishSession(db, 'o1', 'a1', 'abandoned', NOW);
  // a self-recorded journey marked "completed" must STILL not credit (manual evidence is not GPS)
  await createManualSession(db, {
    id: 'm1', ownerId: 'o1', name: 'Past', distanceKm: 5, completion: 'completed', startedAt: NOW,
    timezone: 'Asia/Kolkata', note: null, now: NOW,
  });
  assert.equal(total(raw, 'g1'), 0);
});

test('unlinked, paused and archived goals are not credited; another owner is untouched', async () => {
  const { raw, db } = await setup();
  addGoal(raw, 'unlinked', { link: null });
  addGoal(raw, 'paused', { status: 'paused' });
  addGoal(raw, 'archived', { status: 'archived' });
  addGoal(raw, 'theirs', { owner: 'o2' });
  addGoal(raw, 'mine');
  await recordedJourney(db, 'j1');
  await finishSession(db, 'o1', 'j1', 'completed', NOW);
  for (const id of ['unlinked', 'paused', 'archived']) assert.equal(events(raw, id).length, 0, id);
  assert.equal(events(raw, 'theirs').length, 0, 'another owner never receives credit');
  assert.equal(total(raw, 'mine'), 1);
});

test('one journey credits every linked goal; journeys accumulate toward the target', async () => {
  const { raw, db } = await setup();
  addGoal(raw, 'a');
  addGoal(raw, 'b');
  for (const id of ['j1', 'j2', 'j3']) {
    await recordedJourney(db, id);
    await finishSession(db, 'o1', id, 'completed', NOW);
  }
  assert.equal(total(raw, 'a'), 3);
  assert.equal(total(raw, 'b'), 3);
});

test('deleting a journey appends one correction and keeps the original (append-only); deleting twice reverses nothing more', async () => {
  const { raw, db } = await setup();
  addGoal(raw, 'g1');
  await recordedJourney(db, 'j1');
  await finishSession(db, 'o1', 'j1', 'completed', NOW);
  assert.equal(await deleteSaved(db, 'o1', 'j1'), true);
  assert.equal(total(raw, 'g1'), 0, 'net progress returns to zero');
  assert.deepEqual(events(raw, 'g1').map((e) => e.delta), [1, -1], 'history is kept, not erased');
  assert.equal(await deleteSaved(db, 'o1', 'j1'), false, 'already gone');
  assert.equal(events(raw, 'g1').length, 2, 'no second reversal');
});

test('deleting a journey that never credited a goal changes no progress', async () => {
  const { raw, db } = await setup();
  await recordedJourney(db, 'j1');
  await finishSession(db, 'o1', 'j1', 'completed', NOW); // no linked goal at the time
  addGoal(raw, 'late'); // linked afterwards: must not be touched by deleting the old journey
  assert.equal(await deleteSaved(db, 'o1', 'j1'), true);
  assert.equal(events(raw, 'late').length, 0);
});

test('save and credit are atomic: if the credit fails the journey is NOT saved', async () => {
  const { raw, db } = await setup();
  addGoal(raw, 'g1');
  await recordedJourney(db, 'j1');
  raw.exec(`CREATE TRIGGER boom BEFORE INSERT ON sankalp_events WHEN NEW.source_type = 'yatra'
            BEGIN SELECT RAISE(ABORT, 'disk full'); END;`);
  await assert.rejects(finishSession(db, 'o1', 'j1', 'completed', NOW));
  const row = await getSession(db, 'o1', 'j1');
  assert.notEqual(row?.state, 'SAVED_LOCAL', 'the journey stays open so nothing is half-saved');
  assert.equal(events(raw, 'g1').length, 0);
});

test('deterministic ids are stable, distinct and valid UUIDs', () => {
  const a = deterministicUuid('credit:g1:j1');
  assert.equal(a, deterministicUuid('credit:g1:j1'));
  assert.notEqual(a, deterministicUuid('credit:g1:j2'));
  assert.notEqual(a, deterministicUuid('reverse:g1:j1'));
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('migration 7 added the link column; only the value yatra is accepted; existing goals are untouched', async () => {
  const { raw } = await setup();
  const cols = (raw.prepare('PRAGMA table_info(sankalp_definitions)').all() as { name: string }[]).map((c) => c.name);
  assert.ok(cols.includes('credit_source'));
  addGoal(raw, 'plain', { link: null });
  assert.equal(
    (raw.prepare(`SELECT credit_source FROM sankalp_definitions WHERE id = 'plain'`).get() as { credit_source: string | null }).credit_source,
    null,
  );
  assert.throws(() => raw.prepare(`UPDATE sankalp_definitions SET credit_source = 'seva' WHERE id = 'plain'`).run());
});
