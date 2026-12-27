import type { SqlExecutor } from '../../core/storage/migrations.ts';
import { localDateOf } from '../sankalp/dates.ts';
import { clearNotifications, listNotifications, markNotificationRead, type InboxNotification } from './notifications-sql.ts';

/**
 * The one copy of the inbox behaviour (load, mark read, clear all, group by day) shared by the phone
 * and web Notifications screens. Collaborators are injected for tests; `inbox-service.ts` wires the real ones.
 */
export interface InboxDeps {
  ownerId(): Promise<string>;
  db(): Promise<SqlExecutor>;
  timeZone(): string;
  nowMs(): number;
  warn(message: string, error: unknown): void;
}

export interface InboxSnapshot {
  ownerId: string;
  /** The device's local calendar day, YYYY-MM-DD, used to split today from earlier. */
  today: string;
  items: InboxNotification[];
}

/** Rejects when the log cannot be read; each screen decides how to show that. */
export async function loadInbox(deps: InboxDeps): Promise<InboxSnapshot> {
  const ownerId = await deps.ownerId();
  const db = await deps.db();
  return { ownerId, today: localDateOf(deps.nowMs(), deps.timeZone()), items: await listNotifications(db, ownerId) };
}

/** Optimistic list update used the moment a notification is opened. */
export function withRead(items: readonly InboxNotification[] | null, id: string): InboxNotification[] | null {
  return items?.map((x) => (x.id === id ? { ...x, read: true } : x)) ?? null;
}

/** Persists "read". Never throws: a failed write only means the dot comes back next time. */
export async function persistRead(deps: InboxDeps, ownerId: string, item: InboxNotification): Promise<void> {
  if (item.read) return;
  try {
    await markNotificationRead(await deps.db(), ownerId, item.id);
  } catch (error) {
    deps.warn('could not mark notification read', error);
  }
}

/** Clears the whole log. Returns false when it failed, so the screen can reload what is really stored. */
export async function clearInbox(deps: InboxDeps, ownerId: string): Promise<boolean> {
  try {
    await clearNotifications(await deps.db(), ownerId);
    return true;
  } catch (error) {
    deps.warn('could not clear notifications', error);
    return false;
  }
}

/** Splits into today and earlier. Until today is known, everything counts as earlier. */
export function groupByDay(
  items: readonly InboxNotification[],
  today: string | null,
  timeZone: string,
): { todays: InboxNotification[]; earlier: InboxNotification[] } {
  const isToday = (n: InboxNotification) => today !== null && localDateOf(Date.parse(n.receivedAt), timeZone) === today;
  return { todays: items.filter(isToday), earlier: items.filter((n) => !isToday(n)) };
}
