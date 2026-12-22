import type { SqlExecutor } from '../storage/migrations.ts';

/**
 * Places the person marked with a heart, kept on this phone only (one preference row per owner: a JSON list of place
 * keys, see `templeKey`). Removed with the rest of the person's data.
 */
export const FAVOURITES_KEY = 'favourites.places';
const MAX = 500;

export function parseFavourites(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 80).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function toggleFavourite(list: readonly string[], key: string): string[] {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key].slice(-MAX);
}

export async function readFavourites(db: SqlExecutor, ownerId: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ value: string }>(
    'SELECT value FROM local_preferences WHERE owner_id = ? AND key = ?',
    ownerId,
    FAVOURITES_KEY,
  );
  return parseFavourites(rows[0]?.value ?? null);
}

export async function writeFavourites(db: SqlExecutor, ownerId: string, list: readonly string[], nowIso: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO local_preferences (owner_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(owner_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    ownerId,
    FAVOURITES_KEY,
    JSON.stringify(list),
    nowIso,
  );
}
