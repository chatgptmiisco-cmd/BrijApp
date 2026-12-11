import { randomUUID } from 'expo-crypto';
import { getDatabase } from '@/core/storage/database';
import { parseSettings, type BhajanSettings } from './bhajan-catalogue';
import { deleteRecordingFile } from './bhajan-files';

export interface Bhajan {
  readonly id: string;
  readonly title: string;
  readonly fileName: string;
  readonly durationMs: number;
  readonly source: 'recorded' | 'uploaded';
  readonly settings: BhajanSettings;
  readonly lyrics: string | null;
  readonly favourite: boolean;
  readonly createdAt: string;
}

interface Row {
  id: string; title: string; file_name: string; duration_ms: number; source: 'recorded' | 'uploaded';
  settings: string; lyrics: string | null; favourite: number; created_at: string;
}

const COLS = 'id, title, file_name, duration_ms, source, settings, lyrics, favourite, created_at';

const toBhajan = (r: Row): Bhajan => ({
  id: r.id, title: r.title, fileName: r.file_name, durationMs: r.duration_ms, source: r.source,
  settings: parseSettings(r.settings), lyrics: r.lyrics, favourite: r.favourite === 1, createdAt: r.created_at,
});

export const bhajanRepository = {
  async list(ownerId: string): Promise<Bhajan[]> {
    const { db } = await getDatabase();
    const rows = await db.getAllAsync<Row>(
      `SELECT ${COLS} FROM local_bhajans WHERE owner_id = ? ORDER BY created_at DESC`, ownerId,
    );
    return rows.map(toBhajan);
  },
  async get(ownerId: string, id: string): Promise<Bhajan | null> {
    const { db } = await getDatabase();
    const row = await db.getFirstAsync<Row>(
      `SELECT ${COLS} FROM local_bhajans WHERE owner_id = ? AND id = ?`, ownerId, id,
    );
    return row ? toBhajan(row) : null;
  },
  async add(ownerId: string, input: { id?: string; title: string; fileName: string; durationMs: number; source: 'recorded' | 'uploaded'; settings: BhajanSettings }): Promise<string> {
    const { db } = await getDatabase();
    const id = input.id ?? randomUUID();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO local_bhajans (${COLS}, owner_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, ?)`,
      id, input.title, input.fileName, Math.max(0, Math.round(input.durationMs)), input.source,
      JSON.stringify(input.settings), now, ownerId, now,
    );
    return id;
  },
  async update(ownerId: string, id: string, patch: { title?: string; settings?: BhajanSettings; lyrics?: string | null; favourite?: boolean; durationMs?: number }): Promise<void> {
    const { db } = await getDatabase();
    const sets: string[] = [];
    const args: (string | number | null)[] = [];
    if (patch.title !== undefined) { sets.push('title = ?'); args.push(patch.title.trim().slice(0, 120) || '-'); }
    if (patch.settings) { sets.push('settings = ?'); args.push(JSON.stringify(patch.settings)); }
    if (patch.lyrics !== undefined) { sets.push('lyrics = ?'); args.push(patch.lyrics); }
    if (patch.favourite !== undefined) { sets.push('favourite = ?'); args.push(patch.favourite ? 1 : 0); }
    if (patch.durationMs !== undefined) { sets.push('duration_ms = ?'); args.push(Math.max(0, Math.round(patch.durationMs))); }
    if (!sets.length) return;
    sets.push('updated_at = ?');
    args.push(new Date().toISOString());
    await db.runAsync(`UPDATE local_bhajans SET ${sets.join(', ')} WHERE owner_id = ? AND id = ?`, ...args, ownerId, id);
  },
  async remove(ownerId: string, id: string): Promise<void> {
    const { db } = await getDatabase();
    const row = await db.getFirstAsync<{ file_name: string }>(
      'SELECT file_name FROM local_bhajans WHERE owner_id = ? AND id = ?', ownerId, id,
    );
    await db.runAsync('DELETE FROM local_bhajans WHERE owner_id = ? AND id = ?', ownerId, id);
    if (row) deleteRecordingFile(ownerId, row.file_name);
  },
};
