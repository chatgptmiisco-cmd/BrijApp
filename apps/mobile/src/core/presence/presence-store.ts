import type { Fix } from '@mera-braj/tracking-core';
import type { SqlExecutor } from '../storage/migrations.ts';
import { MAX_ACCURACY_M, stepDistance, type Cursor } from './distance.ts';
import { regionAt } from './regions.ts';

/**
 * Storage for the always-on location (opt-in per signed-in person, on this phone only).
 *
 * What is kept: the metres covered per local day, whether it is switched on, the single last position
 * used to measure the next step (overwritten every time, never a trail), the town it was in, and when
 * the last "you are in <town>" notice was shown. What is NOT kept: any route, any list of positions.
 */

const ENABLED = 'presence.enabled';
const CURSOR = 'presence.cursor';
const NOTICE = 'presence.notice';

/** After this long without a fix the remembered town is no longer shown as "where you are now". */
export const REGION_FRESH_MS = 3 * 60 * 60 * 1000;
/** The same town is announced again only after this long, so walking along its edge never repeats it. */
export const NOTICE_REPEAT_MS = 12 * 60 * 60 * 1000;

interface StoredCursor extends Cursor {
  /** Last time ANY usable fix was seen (also while standing still). */
  readonly seenAtMs: number;
  readonly region: string | null;
}

async function readPref(db: SqlExecutor, ownerId: string, key: string): Promise<string | null> {
  const rows = await db.getAllAsync<{ value: string }>(
    'SELECT value FROM local_preferences WHERE owner_id = ? AND key = ?',
    ownerId,
    key,
  );
  return rows[0]?.value ?? null;
}

async function writePref(db: SqlExecutor, ownerId: string, key: string, value: string, nowIso: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO local_preferences (owner_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(owner_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    ownerId,
    key,
    value,
    nowIso,
  );
}

function parseCursor(raw: string | null): StoredCursor | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<StoredCursor>;
    if (
      typeof v.latitude === 'number' &&
      typeof v.longitude === 'number' &&
      typeof v.timestampMs === 'number' &&
      typeof v.accuracyM === 'number' &&
      typeof v.seenAtMs === 'number'
    ) {
      return {
        latitude: v.latitude,
        longitude: v.longitude,
        timestampMs: v.timestampMs,
        accuracyM: v.accuracyM,
        seenAtMs: v.seenAtMs,
        region: typeof v.region === 'string' ? v.region : null,
      };
    }
  } catch {
    // fall through: an unreadable cursor is simply dropped
  }
  return null;
}

export async function isPresenceEnabled(db: SqlExecutor, ownerId: string): Promise<boolean> {
  return (await readPref(db, ownerId, ENABLED)) === '1';
}

export async function setPresenceEnabled(
  db: SqlExecutor,
  ownerId: string,
  enabled: boolean,
  nowIso: string,
): Promise<void> {
  if (enabled) {
    await writePref(db, ownerId, ENABLED, '1', nowIso);
    return;
  }
  // Switching off forgets the last position and the notice record; the daily totals stay (they are
  // the person's own history and are removed by Delete my data).
  await db.runAsync(
    'DELETE FROM local_preferences WHERE owner_id = ? AND key IN (?, ?, ?)',
    ownerId,
    ENABLED,
    CURSOR,
    NOTICE,
  );
}

export interface RecordResult {
  readonly addedM: number;
  readonly region: string | null;
  /** A town to announce now (entered a different town), or null. */
  readonly announce: string | null;
}

/**
 * Apply a batch of fixes (oldest first). Adds distance to the right local day, tracks the current
 * town, and says whether a "you are in <town>" notice is due. `localDateOf` is injected so this stays
 * pure and testable.
 */
export async function recordPresence(
  db: SqlExecutor,
  ownerId: string,
  fixes: readonly Fix[],
  localDateOf: (ms: number) => string,
  nowIso: string,
): Promise<RecordResult> {
  let stored = parseCursor(await readPref(db, ownerId, CURSOR));
  let cursor: Cursor | null = stored;
  let region = stored?.region ?? null;
  let seenAtMs = stored?.seenAtMs ?? 0;
  const perDay = new Map<string, number>();

  for (const fix of [...fixes].sort((a, b) => a.timestampMs - b.timestampMs)) {
    const step = stepDistance(cursor, fix);
    if (step.accepted && step.cursor) {
      region = regionAt(step.cursor.latitude, step.cursor.longitude);
      seenAtMs = Math.max(seenAtMs, fix.timestampMs);
    } else if (step.cursor && fix.accuracyM !== null && fix.accuracyM <= MAX_ACCURACY_M) {
      // usable but only noise: the person is still here
      seenAtMs = Math.max(seenAtMs, fix.timestampMs);
    }
    cursor = step.cursor;
    if (step.addedM > 0) {
      const day = localDateOf(fix.timestampMs);
      perDay.set(day, (perDay.get(day) ?? 0) + step.addedM);
    }
  }

  let addedM = 0;
  for (const [day, metres] of perDay) {
    addedM += metres;
    await db.runAsync(
      `INSERT INTO presence_daily (owner_id, local_date, distance_m, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(owner_id, local_date) DO UPDATE
         SET distance_m = distance_m + excluded.distance_m, updated_at = excluded.updated_at`,
      ownerId,
      day,
      metres,
      nowIso,
    );
  }

  if (cursor) {
    const next: StoredCursor = { ...cursor, seenAtMs, region };
    await writePref(db, ownerId, CURSOR, JSON.stringify(next), nowIso);
  }

  let announce: string | null = null;
  if (region) {
    const raw = await readPref(db, ownerId, NOTICE);
    let last: { region?: string; atMs?: number } = {};
    try {
      last = raw ? (JSON.parse(raw) as typeof last) : {};
    } catch {
      last = {};
    }
    const nowMs = Date.parse(nowIso);
    const repeat = typeof last.atMs === 'number' && nowMs - last.atMs > NOTICE_REPEAT_MS;
    if (last.region !== region || repeat) {
      announce = region;
      await writePref(db, ownerId, NOTICE, JSON.stringify({ region, atMs: nowMs }), nowIso);
    }
  }
  return { addedM, region, announce };
}

export interface PresenceSummary {
  readonly enabled: boolean;
  /** The town the last fix was in, only while that fix is recent; otherwise null. */
  readonly region: string | null;
  readonly todayM: number;
  readonly last7DaysM: number;
  readonly totalM: number;
}

export async function readPresence(
  db: SqlExecutor,
  ownerId: string,
  today: string,
  weekStart: string,
  nowMs: number,
): Promise<PresenceSummary> {
  const enabled = await isPresenceEnabled(db, ownerId);
  const cursor = parseCursor(await readPref(db, ownerId, CURSOR));
  const region = cursor && nowMs - cursor.seenAtMs <= REGION_FRESH_MS ? cursor.region : null;
  const rows = await db.getAllAsync<{ today: number | null; week: number | null; total: number | null }>(
    `SELECT SUM(CASE WHEN local_date = ? THEN distance_m END) AS today,
            SUM(CASE WHEN local_date >= ? AND local_date <= ? THEN distance_m END) AS week,
            SUM(distance_m) AS total
       FROM presence_daily WHERE owner_id = ?`,
    today,
    weekStart,
    today,
    ownerId,
  );
  const r = rows[0];
  return {
    enabled,
    region,
    todayM: r?.today ?? 0,
    last7DaysM: r?.week ?? 0,
    totalM: r?.total ?? 0,
  };
}
