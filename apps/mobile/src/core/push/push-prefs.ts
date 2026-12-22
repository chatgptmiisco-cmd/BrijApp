import { getDatabase } from '@/core/storage/database';

/** This phone's push choice, kept per person (owner) in the local preferences table. Nothing here is uploaded. */
const ENABLED = 'push.enabled';
const TOKEN = 'push.token';

async function read(ownerId: string, key: string): Promise<string | null> {
  const { db } = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM local_preferences WHERE owner_id = ? AND key = ?', ownerId, key);
  return row?.value ?? null;
}

async function write(ownerId: string, key: string, value: string | null): Promise<void> {
  const { db } = await getDatabase();
  if (value === null) {
    await db.runAsync('DELETE FROM local_preferences WHERE owner_id = ? AND key = ?', ownerId, key);
    return;
  }
  await db.runAsync(
    `INSERT INTO local_preferences (owner_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(owner_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    ownerId, key, value, new Date().toISOString(),
  );
}

const ASKED = 'push.asked';

export const pushPrefs = {
  /** The person already made a choice on this phone (turned it on or off in Settings): never offer it again by itself. */
  hasChoice: async (ownerId: string) => (await read(ownerId, ENABLED)) !== null,
  /** The one automatic offer after login / sign-up has been made (or answered) for this person on this phone. */
  wasAsked: async (ownerId: string) => (await read(ownerId, ASKED)) === '1',
  markAsked: (ownerId: string) => write(ownerId, ASKED, '1'),
  isEnabled: async (ownerId: string) => (await read(ownerId, ENABLED)) === '1',
  setEnabled: (ownerId: string, on: boolean) => write(ownerId, ENABLED, on ? '1' : '0'),
  getToken: (ownerId: string) => read(ownerId, TOKEN),
  setToken: (ownerId: string, token: string | null) => write(ownerId, TOKEN, token),
};
