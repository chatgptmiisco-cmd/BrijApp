import { randomUUID } from 'expo-crypto';
import { getDatabase } from '@/core/storage/database';
import { type OwnerKind } from '@mera-braj/domain';

const ACTIVE_OWNER_KEY = 'activeOwnerId';

export interface ActiveOwner {
  readonly id: string;
  readonly kind: OwnerKind;
}

/**
 * Local owners. A guest owner is a locally generated UUID — never a fabricated server user. All
 * private local records are keyed by `owner_id`, so switching owner changes which rows are visible.
 */
export const identityRepository = {
  /** Returns the active owner, creating the device's guest owner on first run. */
  async ensureActiveOwner(): Promise<ActiveOwner> {
    const { db } = await getDatabase();

    const pref = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM device_preferences WHERE key = ?',
      ACTIVE_OWNER_KEY,
    );
    if (pref) {
      const owner = await db.getFirstAsync<{ id: string; kind: OwnerKind }>(
        'SELECT id, kind FROM local_owners WHERE id = ?',
        pref.value,
      );
      if (owner) return owner;
      // dangling pointer (owner row removed, e.g. by deletion): fall through and mint a new guest
    }

    const id = randomUUID();
    const now = new Date().toISOString();
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync(
        'INSERT INTO local_owners (id, kind, created_at, last_active_at) VALUES (?, ?, ?, ?)',
        id,
        'guest',
        now,
        now,
      );
      await txn.runAsync(
        `INSERT INTO device_preferences (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        ACTIVE_OWNER_KEY,
        id,
        now,
      );
    });
    return { id, kind: 'guest' };
  },
};
