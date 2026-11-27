import type { SqlExecutor } from '../../core/storage/migrations.ts';

/**
 * Listening history (SHR-09), local only. A listen records the time ACTUALLY played, so history
 * never claims more than was heard. Every query is scoped to the owner.
 */
export interface ListenRecord {
  readonly id: string;
  readonly itemId: string;
  readonly startedAt: string;
  readonly playedMs: number;
  readonly completed: boolean;
  /** True for development test audio: never counts as real devotional listening. */
  readonly isFixture: boolean;
}

/** Plays shorter than this are accidental taps and are not recorded. */
export const MIN_RECORDED_MS = 3000;

export async function recordListen(
  db: SqlExecutor,
  ownerId: string,
  listen: ListenRecord,
): Promise<boolean> {
  const played = Math.max(0, Math.round(listen.playedMs));
  if (played < MIN_RECORDED_MS) return false;
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO local_listens (id, owner_id, item_id, started_at, played_ms, completed, is_fixture)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    listen.id,
    ownerId,
    listen.itemId,
    listen.startedAt,
    played,
    listen.completed ? 1 : 0,
    listen.isFixture ? 1 : 0,
  );
  return (result as { changes?: number }).changes === 1;
}

interface Row {
  id: string;
  item_id: string;
  started_at: string;
  played_ms: number;
  completed: number;
  is_fixture: number;
}

export async function listRecentListens(
  db: SqlExecutor,
  ownerId: string,
  limit = 30,
): Promise<ListenRecord[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT id, item_id, started_at, played_ms, completed, is_fixture
       FROM local_listens WHERE owner_id = ? ORDER BY started_at DESC, id LIMIT ?`,
    ownerId,
    Math.min(Math.max(1, limit), 200),
  );
  return rows.map((r) => ({
    id: r.id,
    itemId: r.item_id,
    startedAt: r.started_at,
    playedMs: r.played_ms,
    completed: r.completed === 1,
    isFixture: r.is_fixture === 1,
  }));
}
