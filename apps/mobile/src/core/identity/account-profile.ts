import { getDatabase } from '@/core/storage/database';

/**
 * What the Profile page shows about the signed-in person. Kept on this phone only, under the account
 * owner (local_preferences), so one account's details are never visible under another owner.
 * The phone number is the one they just signed in with; the name exists only if they typed it at sign-up.
 */
export interface AccountProfile {
  readonly phone: string | null;
  readonly name: string | null;
  /** File name of the profile photo kept on this phone (never uploaded). */
  readonly photo: string | null;
}

const PHONE = 'profile.phone';
const NAME = 'profile.name';
const PHOTO = 'profile.photo';
export const MAX_NAME_LENGTH = 60;

async function put(ownerId: string, key: string, value: string): Promise<void> {
  const { db } = await getDatabase();
  await db.runAsync(
    `INSERT INTO local_preferences (owner_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(owner_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    ownerId, key, value, new Date().toISOString(),
  );
}

export const accountProfile = {
  async save(ownerId: string, input: { phone: string; name?: string }): Promise<void> {
    await put(ownerId, PHONE, input.phone);
    if (input.name) await put(ownerId, NAME, input.name.slice(0, 80));
  },

  async setName(ownerId: string, name: string): Promise<void> {
    await put(ownerId, NAME, name.trim().slice(0, MAX_NAME_LENGTH));
  },

  async setPhoto(ownerId: string, fileName: string | null): Promise<void> {
    if (fileName) {
      await put(ownerId, PHOTO, fileName);
      return;
    }
    const { db } = await getDatabase();
    await db.runAsync('DELETE FROM local_preferences WHERE owner_id = ? AND key = ?', ownerId, PHOTO);
  },

  async load(ownerId: string): Promise<AccountProfile> {
    const { db } = await getDatabase();
    const rows = await db.getAllAsync<{ key: string; value: string }>(
      'SELECT key, value FROM local_preferences WHERE owner_id = ? AND key IN (?, ?, ?)',
      ownerId, PHONE, NAME, PHOTO,
    );
    const get = (k: string) => rows.find((r) => r.key === k)?.value ?? null;
    return { phone: get(PHONE), name: get(NAME), photo: get(PHOTO) };
  },
};
