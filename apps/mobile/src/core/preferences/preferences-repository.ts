import { getDatabase } from '@/core/storage/database';
import { type PreferenceRow } from './preferences';

/** Durable storage for device preferences (SQLite `device_preferences`, migration 0002). */
export const preferencesRepository = {
  async loadAll(): Promise<PreferenceRow[]> {
    const { db } = await getDatabase();
    return db.getAllAsync<PreferenceRow>('SELECT key, value FROM device_preferences');
  },

  async save(key: string, value: string): Promise<void> {
    const { db } = await getDatabase();
    await db.runAsync(
      `INSERT INTO device_preferences (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      key,
      value,
      new Date().toISOString(),
    );
  },
};
