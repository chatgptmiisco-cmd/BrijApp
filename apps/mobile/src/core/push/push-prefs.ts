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

export const pushPrefs = {
  isEnabled: async (ownerId: string) => (await read(ownerId, ENABLED)) === '1',
  setEnabled: (ownerId: string, on: boolean) => write(ownerId, ENABLED, on ? '1' : '0'),
  getToken: (ownerId: string) => read(ownerId, TOKEN),
  setToken: (ownerId: string, token: string | null) => write(ownerId, TOKEN, token),
};
