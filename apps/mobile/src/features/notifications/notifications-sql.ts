import type { SqlExecutor } from '../../core/storage/migrations.ts';

/**
 * The notification log behind the Notifications page: one row per notification delivered or tapped
 * on this phone. `id` is the OS notification identifier, so logging the same notification twice
 * (once on delivery, once on tap) never duplicates it. Every query is scoped to the owner.
 */
export interface InboxNotification {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly route: string | null;
  readonly receivedAt: string;
  readonly read: boolean;
}

export async function logNotification(
  db: SqlExecutor,
  ownerId: string,
  entry: { id: string; title: string; body: string; route: string | null },
  now: string,
): Promise<void> {
  const title = entry.title.trim().slice(0, 200);
  if (title === '') return; // nothing worth a row without at least a title
  await db.runAsync(
    `INSERT OR IGNORE INTO local_notifications (id, owner_id, title, body, route, received_at, read)
     VALUES (?, ?, ?, ?, ?, ?, 0)`,
    entry.id,
    ownerId,
    title,
    entry.body.trim().slice(0, 2000),
    entry.route,
    now,
  );
}

interface Row {
  id: string;
  title: string;
  body: string;
  route: string | null;
  received_at: string;
  read: number;
}

export async function listNotifications(db: SqlExecutor, ownerId: string, limit = 100): Promise<InboxNotification[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT id, title, body, route, received_at, read FROM local_notifications
      WHERE owner_id = ? ORDER BY received_at DESC, id LIMIT ?`,
    ownerId,
    Math.min(Math.max(1, limit), 200),
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    route: r.route,
    receivedAt: r.received_at,
    read: r.read === 1,
  }));
}

export async function markNotificationRead(db: SqlExecutor, ownerId: string, id: string): Promise<void> {
  await db.runAsync(`UPDATE local_notifications SET read = 1 WHERE owner_id = ? AND id = ?`, ownerId, id);
}

export async function clearNotifications(db: SqlExecutor, ownerId: string): Promise<void> {
  await db.runAsync(`DELETE FROM local_notifications WHERE owner_id = ?`, ownerId);
}
