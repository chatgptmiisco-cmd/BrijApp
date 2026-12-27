import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { clearInbox, groupByDay, loadInbox, persistRead, withRead, type InboxDeps } from './inbox-actions';
import type { InboxNotification } from './notifications-sql';

const log = createLogger('notifications-inbox');

export const inboxDeps: InboxDeps = {
  ownerId: async () => (await identityRepository.ensureActiveOwner()).id,
  db: async () => (await getDatabase()).db,
  timeZone: deviceTimeZone,
  nowMs: () => Date.now(),
  warn: (message, error) => log.warn(message, error),
};

export const inbox = {
  load: () => loadInbox(inboxDeps),
  markRead: (ownerId: string, item: InboxNotification) => persistRead(inboxDeps, ownerId, item),
  clear: (ownerId: string) => clearInbox(inboxDeps, ownerId),
  withRead,
  group: (items: readonly InboxNotification[], today: string | null) => groupByDay(items, today, deviceTimeZone()),
};
