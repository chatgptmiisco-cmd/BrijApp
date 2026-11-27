import type { SqlExecutor } from '../storage/migrations.ts';
import { CONTENT_KINDS, KIND_META, validateContent, type ContentData, type ContentIssue, type ContentKind } from './content-types.ts';

/**
 * Storage for owner-added and sample content. The device keeps one shared library (it is not personal
 * data). Every write is validated first, and deleting an item also removes the items that point at it.
 */
export interface ContentItem {
  readonly id: string;
  readonly kind: ContentKind;
  readonly data: ContentData;
  /** True for developer placeholder content; editing an item makes it the owner's own (false). */
  readonly sample: boolean;
  readonly createdAt: string;
}

interface Row {
  id: string;
  kind: ContentKind;
  data: string;
  sample: number;
  created_at: string;
}

function toItem(r: Row): ContentItem | null {
  try {
    const data = JSON.parse(r.data) as ContentData;
    if (data === null || typeof data !== 'object' || Array.isArray(data)) return null;
    return { id: r.id, kind: r.kind, data, sample: r.sample === 1, createdAt: r.created_at };
  } catch {
    return null; // a damaged row is skipped, never shown half-parsed
  }
}

export async function listContent(db: SqlExecutor, kind: ContentKind): Promise<ContentItem[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT id, kind, data, sample, created_at FROM local_content WHERE kind = ? ORDER BY created_at, id`,
    kind,
  );
  return rows.map(toItem).filter((x): x is ContentItem => x !== null);
}

export async function countContent(db: SqlExecutor): Promise<Record<ContentKind, number>> {
  const rows = await db.getAllAsync<{ kind: ContentKind; n: number }>(
    `SELECT kind, COUNT(*) AS n FROM local_content GROUP BY kind`,
  );
  const out = Object.fromEntries(CONTENT_KINDS.map((k) => [k, 0])) as Record<ContentKind, number>;
  for (const r of rows) out[r.kind] = r.n;
  return out;
}

async function idsByKind(db: SqlExecutor): Promise<Partial<Record<ContentKind, Set<string>>>> {
  const rows = await db.getAllAsync<{ id: string; kind: ContentKind }>(`SELECT id, kind FROM local_content`);
  const out: Partial<Record<ContentKind, Set<string>>> = {};
  for (const r of rows) (out[r.kind] ??= new Set()).add(r.id);
  return out;
}

/** Cleans the form values: trims strings, turns empty into null, numbers into numbers. */
export function normalizeContent(kind: ContentKind, data: ContentData): ContentData {
  const out: Record<string, string | number | boolean | null> = {};
  for (const f of KIND_META[kind].fields) {
    const raw = data[f.key];
    if (f.type === 'bool') {
      out[f.key] = raw === true;
    } else if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
      out[f.key] = null;
    } else if (f.type === 'number') {
      out[f.key] = Number(raw);
    } else {
      out[f.key] = String(raw).trim();
    }
  }
  return out;
}

export async function saveContent(
  db: SqlExecutor,
  item: { id: string; kind: ContentKind; data: ContentData },
  now: string,
): Promise<{ ok: true } | { ok: false; issues: ContentIssue[] }> {
  const data = normalizeContent(item.kind, item.data);
  const issues = validateContent(item.kind, data, await idsByKind(db));
  if (issues.length > 0) return { ok: false, issues };
  await db.runAsync(
    `INSERT INTO local_content (id, kind, data, sample, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)
     ON CONFLICT (id) DO UPDATE SET data = excluded.data, sample = 0, updated_at = excluded.updated_at
     WHERE local_content.kind = excluded.kind`,
    item.id,
    item.kind,
    JSON.stringify(data),
    now,
    now,
  );
  return { ok: true };
}

/** Deletes an item and, one level down, everything that references it (e.g. a community's events). */
export async function deleteContent(db: SqlExecutor, id: string): Promise<boolean> {
  const result = await db.runAsync(`DELETE FROM local_content WHERE id = ?`, id);
  const deleted = (result as { changes?: number }).changes === 1;
  if (!deleted) return false;
  for (const kind of CONTENT_KINDS) {
    for (const f of KIND_META[kind].fields) {
      if (f.type === 'ref') {
        await db.runAsync(`DELETE FROM local_content WHERE kind = ? AND json_extract(data, ?) = ?`, kind, `$.${f.key}`, id);
      }
    }
  }
  return true;
}

export interface SeedItem {
  readonly id: string;
  readonly kind: ContentKind;
  readonly data: ContentData;
}

const SEED_KEY_V1 = 'content_seeded_v1';
const SEED_KEY_V2 = 'content_seeded_v2';
const SEED_KEY = 'content_seeded_v3';

/**
 * Adds the sample library once per device. A device that already had version 1 only gets its untouched
 * SAMPLE rows refreshed to the current text (items the owner edited or deleted are left alone, and
 * deleted samples stay deleted). Returns true when anything was written.
 */
export async function seedContentOnce(db: SqlExecutor, seed: readonly SeedItem[], now: string): Promise<boolean> {
  const marks = await db.getAllAsync<{ key: string }>(
    `SELECT key FROM device_preferences WHERE key IN (?, ?, ?)`,
    SEED_KEY_V1,
    SEED_KEY_V2,
    SEED_KEY,
  );
  const keys = new Set(marks.map((m) => m.key));
  if (keys.has(SEED_KEY)) return false;
  const fresh = !keys.has(SEED_KEY_V1) && !keys.has(SEED_KEY_V2);
  for (const s of seed) {
    const json = JSON.stringify(normalizeContent(s.kind, s.data));
    if (fresh) {
      await db.runAsync(
        `INSERT OR IGNORE INTO local_content (id, kind, data, sample, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)`,
        s.id,
        s.kind,
        json,
        now,
        now,
      );
    } else {
      await db.runAsync(
        `UPDATE local_content SET data = ?, updated_at = ? WHERE id = ? AND kind = ? AND sample = 1`,
        json,
        now,
        s.id,
        s.kind,
      );
    }
  }
  await db.runAsync(`INSERT INTO device_preferences (key, value, updated_at) VALUES (?, '1', ?)`, SEED_KEY, now);
  return true;
}

/* ---- the person's own choices in the Parivar / Seva previews (this phone only) ---- */

export type ChoiceKind = 'community_join' | 'event_rsvp' | 'seva_interest';

export async function listChoices(db: SqlExecutor, ownerId: string, kind: ChoiceKind): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ ref_id: string }>(
    `SELECT ref_id FROM local_choices WHERE owner_id = ? AND kind = ?`,
    ownerId,
    kind,
  );
  return new Set(rows.map((r) => r.ref_id));
}

export async function setChoice(
  db: SqlExecutor,
  ownerId: string,
  kind: ChoiceKind,
  refId: string,
  on: boolean,
  now: string,
): Promise<void> {
  if (on) {
    await db.runAsync(
      `INSERT OR IGNORE INTO local_choices (owner_id, kind, ref_id, created_at) VALUES (?, ?, ?, ?)`,
      ownerId,
      kind,
      refId,
      now,
    );
  } else {
    await db.runAsync(`DELETE FROM local_choices WHERE owner_id = ? AND kind = ? AND ref_id = ?`, ownerId, kind, refId);
  }
}
