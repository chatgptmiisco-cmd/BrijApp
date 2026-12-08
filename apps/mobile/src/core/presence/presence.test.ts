import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { Fix } from '@mera-braj/tracking-core';
import { MIGRATIONS } from '../storage/migration-list.ts';
import { runMigrations } from '../storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../storage/migrations.ts';
import { MAX_GAP_MS, stepDistance } from './distance.ts';
import { isPresenceEnabled, readPresence, recordPresence, setPresenceEnabled } from './presence-store.ts';
import { BRIJ_TOWNS, townById } from './braj-towns.ts';
import { regionAt, sameRegion } from './regions.ts';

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
  raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run('o1', 'account', 'x');
  return { raw, db };
}

const T0 = Date.parse('2026-12-08T04:00:00Z');
// roughly 111 m per 0.001 degree of latitude
const fix = (i: number, lat: number, lon: number, accuracyM: number | null = 10, t = T0 + i * 60_000): Fix => ({
  id: `f${i}`,
  latitude: lat,
  longitude: lon,
  timestampMs: t,
  accuracyM,
});
const day = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 10);

test('regionAt recognises the towns, picks none far away and the nearest when near two', () => {
  assert.equal(regionAt(27.4924, 77.6737), 'Mathura');
  assert.equal(regionAt(27.5794, 77.7006), 'Vrindavan');
  assert.equal(regionAt(28.6139, 77.209), null); // Delhi
  assert.equal(regionAt(95, 0), null); // invalid
  assert.ok(sameRegion(' mathura ', 'Mathura'));
  assert.ok(!sameRegion(null, 'Mathura'));
});

test('the Braj towns list has all 44 towns, unique, and every recognised town resolves to itself', () => {
  assert.equal(BRIJ_TOWNS.length, 44);
  assert.equal(new Set(BRIJ_TOWNS.map((x) => x.id.toLowerCase())).size, 44);
  const count = (s: string) => BRIJ_TOWNS.filter((x) => x.state === s).length;
  assert.deepEqual([count('Uttar Pradesh'), count('Rajasthan'), count('Haryana')], [25, 11, 8]);
  for (const town of BRIJ_TOWNS) {
    assert.ok(town.en && town.hi && town.gu, town.id);
    for (const temple of town.temples) assert.ok(temple.en && temple.hi, town.id);
    if (town.centre) assert.equal(regionAt(town.centre.latitude, town.centre.longitude), town.id, town.id);
  }
  assert.equal(townById(' mathura ')?.hi, 'मथुरा');
  assert.equal(regionAt(27.5359, 77.687), null); // between Mathura and Vrindavan
});
test('stepDistance adds real movement and ignores noise, bad accuracy, old fixes and jumps', () => {
  const a = stepDistance(null, fix(0, 27.4924, 77.6737));
  assert.equal(a.addedM, 0);
  assert.ok(a.cursor);

  const noise = stepDistance(a.cursor, fix(1, 27.49241, 77.67371)); // ~1 m
  assert.equal(noise.addedM, 0);
  assert.equal(noise.cursor, a.cursor); // reference point did not move

  const moved = stepDistance(a.cursor, fix(2, 27.4934, 77.6737)); // ~111 m in 2 min
  assert.ok(moved.addedM > 100 && moved.addedM < 125, String(moved.addedM));

  assert.equal(stepDistance(a.cursor, fix(3, 27.5, 77.7, 400)).addedM, 0); // poor accuracy
  assert.equal(stepDistance(a.cursor, fix(4, 27.5, 77.7, null)).addedM, 0); // unknown accuracy
  assert.equal(stepDistance(a.cursor, fix(5, 27.4934, 77.6737, 10, T0 - 1000)).addedM, 0); // older

  const jump = stepDistance(a.cursor, fix(6, 28.5, 77.6737, 10, T0 + 60_000)); // ~120 km in a minute
  assert.equal(jump.addedM, 0);
  assert.equal(jump.cursor?.latitude, 28.5);

  const gap = stepDistance(a.cursor, fix(7, 27.52, 77.6737, 10, T0 + MAX_GAP_MS + 1000));
  assert.equal(gap.addedM, 0); // unknown travel is never guessed
});

test('slow real movement still adds up once it clears the noise', () => {
  const start = stepDistance(null, fix(0, 27.4924, 77.6737, 10));
  let cursor = start.cursor;
  let total = 0;
  for (let i = 1; i <= 10; i++) {
    const s = stepDistance(cursor, fix(i, 27.4924 + i * 0.0001, 77.6737, 10)); // ~11 m a minute
    total += s.addedM;
    cursor = s.cursor;
  }
  assert.ok(total > 60 && total < 125, String(total)); // ~111 m walked, minus the first noisy step
});

test('recordPresence adds to the right day, tracks the town and announces a new town once', async () => {
  const { db } = await setup();
  const now = new Date(T0 + 10 * 60_000).toISOString();
  const first = await recordPresence(
    db,
    'o1',
    [fix(0, 27.4924, 77.6737), fix(1, 27.4934, 77.6737), fix(2, 27.4944, 77.6737)],
    day,
    now,
  );
  assert.ok(first.addedM > 200 && first.addedM < 250, String(first.addedM));
  assert.equal(first.region, 'Mathura');
  assert.equal(first.announce, 'Mathura');

  const again = await recordPresence(db, 'o1', [fix(3, 27.4954, 77.6737)], day, now);
  assert.equal(again.announce, null); // same town: no second notice

  const toVrindavan = await recordPresence(db, 'o1', [fix(100, 27.5794, 77.7006, 10, T0 + 3 * 3600_000)], day, new Date(T0 + 3 * 3600_000).toISOString());
  assert.equal(toVrindavan.region, 'Vrindavan');
  assert.equal(toVrindavan.announce, 'Vrindavan');

  const summary = await readPresence(db, 'o1', day(T0), '2026-12-02', T0 + 3 * 3600_000 + 60_000);
  assert.ok(summary.todayM > 300 && summary.todayM < 360, String(summary.todayM));
  assert.equal(summary.totalM, summary.todayM);
  assert.equal(summary.region, 'Vrindavan');
});

test('the town is not shown as current once the last fix is old, and nothing is stored when off', async () => {
  const { db, raw } = await setup();
  assert.equal(await isPresenceEnabled(db, 'o1'), false);
  await setPresenceEnabled(db, 'o1', true, 'x');
  assert.equal(await isPresenceEnabled(db, 'o1'), true);
  await recordPresence(db, 'o1', [fix(0, 27.4924, 77.6737)], day, new Date(T0).toISOString());
  const stale = await readPresence(db, 'o1', day(T0), '2026-12-02', T0 + 4 * 3600_000);
  assert.equal(stale.region, null);

  await setPresenceEnabled(db, 'o1', false, 'x');
  assert.equal(await isPresenceEnabled(db, 'o1'), false);
  const left = raw.prepare("SELECT COUNT(*) AS n FROM local_preferences WHERE key LIKE 'presence.%'").get() as { n: number };
  assert.equal(left.n, 0); // last position forgotten
});

test('daily totals are removed with the owner', async () => {
  const { db, raw } = await setup();
  await recordPresence(db, 'o1', [fix(0, 27.4924, 77.6737), fix(1, 27.4934, 77.6737)], day, new Date(T0).toISOString());
  assert.equal((raw.prepare('SELECT COUNT(*) AS n FROM presence_daily').get() as { n: number }).n, 1);
  raw.prepare('DELETE FROM local_owners WHERE id = ?').run('o1');
  assert.equal((raw.prepare('SELECT COUNT(*) AS n FROM presence_daily').get() as { n: number }).n, 0);
});

