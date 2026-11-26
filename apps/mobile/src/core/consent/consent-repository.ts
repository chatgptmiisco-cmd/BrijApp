import { getDatabase } from '@/core/storage/database';
import { isConsentPurpose, type ConsentEvent } from './consent';

interface Row {
  id: string;
  purpose: string;
  action: string;
  notice_version: string;
  source: string;
  occurred_at: string;
}

export const consentRepository = {
  async loadForOwner(ownerId: string): Promise<ConsentEvent[]> {
    const { db } = await getDatabase();
    const rows = await db.getAllAsync<Row>(
      `SELECT id, purpose, action, notice_version, source, occurred_at
       FROM local_consent_events WHERE owner_id = ? ORDER BY occurred_at, id`,
      ownerId,
    );
    return rows.flatMap((r) =>
      isConsentPurpose(r.purpose) && (r.action === 'grant' || r.action === 'withdraw')
        ? [
            {
              id: r.id,
              purpose: r.purpose,
              action: r.action,
              noticeVersion: r.notice_version,
              source: r.source,
              occurredAt: r.occurred_at,
            } satisfies ConsentEvent,
          ]
        : [],
    );
  },

  /** Durable append. Resolves only after the row is committed. */
  async append(ownerId: string, event: ConsentEvent): Promise<void> {
    const { db } = await getDatabase();
    await db.runAsync(
      `INSERT INTO local_consent_events
         (id, owner_id, purpose, action, notice_version, source, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      event.id,
      ownerId,
      event.purpose,
      event.action,
      event.noticeVersion,
      event.source,
      event.occurredAt,
    );
  },
};
