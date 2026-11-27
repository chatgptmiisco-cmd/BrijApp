import type { SqlExecutor } from '../../core/storage/migrations.ts';

/**
 * Journey photo records (YAT-05). Pure SQL; the image files themselves are handled by photo-service.ts.
 *
 * Rules: a photo belongs to one of the owner's SAVED journeys, at most MAX_PHOTOS per journey; the
 * stored `file_name` can never contain a path (checked by the database too); deleting a journey
 * deletes its photo records (cascade) and the caller removes the files; another owner can never read
 * or remove a photo.
 */

export const MAX_PHOTOS_PER_JOURNEY = 12;

export interface PhotoRecord {
  readonly id: string;
  readonly sessionId: string;
  readonly fileName: string;
  readonly width: number;
  readonly height: number;
  readonly bytes: number | null;
  readonly createdAt: string;
}

export type AddPhotoResult = { ok: true } | { ok: false; reason: 'NO_SUCH_JOURNEY' | 'LIMIT' | 'BAD_FILE' };

const SAFE_FILE = /^[A-Za-z0-9._-]{1,100}$/;

export function isSafePhotoFileName(name: string): boolean {
  return SAFE_FILE.test(name) && !name.includes('..');
}

export async function addPhoto(
  db: SqlExecutor,
  ownerId: string,
  photo: PhotoRecord,
): Promise<AddPhotoResult> {
  if (!isSafePhotoFileName(photo.fileName)) return { ok: false, reason: 'BAD_FILE' };
  const journey = await db.getAllAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM local_sessions WHERE owner_id = ? AND id = ? AND state = 'SAVED_LOCAL'`,
    ownerId,
    photo.sessionId,
  );
  if ((journey[0]?.n ?? 0) === 0) return { ok: false, reason: 'NO_SUCH_JOURNEY' };
  const count = await db.getAllAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM local_media WHERE owner_id = ? AND session_id = ?',
    ownerId,
    photo.sessionId,
  );
  if ((count[0]?.n ?? 0) >= MAX_PHOTOS_PER_JOURNEY) return { ok: false, reason: 'LIMIT' };
  await db.runAsync(
    `INSERT INTO local_media (id, owner_id, session_id, file_name, width, height, bytes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    photo.id,
    ownerId,
    photo.sessionId,
    photo.fileName,
    photo.width,
    photo.height,
    photo.bytes,
    photo.createdAt,
  );
  return { ok: true };
}

interface Row {
  id: string;
  session_id: string;
  file_name: string;
  width: number;
  height: number;
  bytes: number | null;
  created_at: string;
}

const toRecord = (r: Row): PhotoRecord => ({
  id: r.id,
  sessionId: r.session_id,
  fileName: r.file_name,
  width: r.width,
  height: r.height,
  bytes: r.bytes,
  createdAt: r.created_at,
});

export async function listPhotos(db: SqlExecutor, ownerId: string, sessionId: string): Promise<PhotoRecord[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT id, session_id, file_name, width, height, bytes, created_at FROM local_media
      WHERE owner_id = ? AND session_id = ? ORDER BY created_at, id`,
    ownerId,
    sessionId,
  );
  return rows.map(toRecord);
}

/** Removes the record and returns its file name so the caller can delete the file; null if not found. */
export async function removePhoto(db: SqlExecutor, ownerId: string, id: string): Promise<string | null> {
  const found = await db.getAllAsync<{ file_name: string }>(
    'SELECT file_name FROM local_media WHERE owner_id = ? AND id = ?',
    ownerId,
    id,
  );
  const name = found[0]?.file_name;
  if (!name) return null;
  await db.runAsync('DELETE FROM local_media WHERE owner_id = ? AND id = ?', ownerId, id);
  return name;
}

/** File names of every photo of a journey (collect BEFORE deleting the journey, then delete the files). */
export async function photoFileNames(db: SqlExecutor, ownerId: string, sessionId: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ file_name: string }>(
    'SELECT file_name FROM local_media WHERE owner_id = ? AND session_id = ?',
    ownerId,
    sessionId,
  );
  return rows.map((r) => r.file_name);
}
