import { randomUUID } from 'expo-crypto';
import { getDatabase } from '@/core/storage/database';
import { type OwnerKind } from '@mera-braj/domain';

const ACTIVE_OWNER_KEY = 'activeOwnerId';
const DEVICE_GUEST_KEY = 'deviceGuestOwnerId';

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

  /** The device's own guest owner id (remembered the first time an account is signed in). */
  async getDeviceGuestOwnerId(): Promise<string | null> {
    const { db } = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM device_preferences WHERE key = ?', DEVICE_GUEST_KEY);
    return row?.value ?? null;
  },

  /**
   * The device's guest owner, created if it was never recorded (for example data from an older build).
   * Signing out must always have somewhere to go, so this never fails for a missing id.
   */
  async ensureDeviceGuestOwnerId(): Promise<string> {
    const existing = await this.getDeviceGuestOwnerId();
    if (existing) {
      const { db } = await getDatabase();
      const row = await db.getFirstAsync<{ id: string }>('SELECT id FROM local_owners WHERE id = ?', existing);
      if (row) return existing;
    }
    const { db } = await getDatabase();
    const id = randomUUID();
    const now = new Date().toISOString();
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync('INSERT INTO local_owners (id, kind, created_at, last_active_at) VALUES (?, ?, ?, ?)', id, 'guest', now, now);
      await txn.runAsync(
        `INSERT INTO device_preferences (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        DEVICE_GUEST_KEY, id, now,
      );
    });
    return id;
  },

  /**
   * Makes `ownerId` the active owner, creating the local owner row if needed. Records are never
   * moved or deleted: each owner keeps its own rows. When leaving a guest owner, that guest id is
   * remembered so signing out returns to the same data.
   */
  async activateOwner(ownerId: string, kind: OwnerKind): Promise<void> {
    const { db } = await getDatabase();
    const now = new Date().toISOString();
    const current = await db.getFirstAsync<{ value: string }>('SELECT value FROM device_preferences WHERE key = ?', ACTIVE_OWNER_KEY);
    const previous = current
      ? await db.getFirstAsync<{ kind: OwnerKind }>('SELECT kind FROM local_owners WHERE id = ?', current.value)
      : null;
    await db.withExclusiveTransactionAsync(async (txn) => {
      if (current && previous?.kind === 'guest') {
        await txn.runAsync(
          `INSERT INTO device_preferences (key, value, updated_at) VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
          DEVICE_GUEST_KEY, current.value, now,
        );
      }
      await txn.runAsync(
        `INSERT INTO local_owners (id, kind, created_at, last_active_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET last_active_at = excluded.last_active_at`,
        ownerId, kind, now, now,
      );
      await txn.runAsync(
        `INSERT INTO device_preferences (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        ACTIVE_OWNER_KEY, ownerId, now,
      );
    });
  },
};
