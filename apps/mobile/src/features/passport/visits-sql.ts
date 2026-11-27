import type { SqlExecutor } from '../../core/storage/migrations.ts';

/**
 * Self-recorded Passport visits (PAS-05). A person may record a place they have been, with a date
 * and a note, without any GPS or QR. Evidence is always labelled MANUAL: it is never presented as
 * verified presence. Every query is scoped to the owner.
 */
export interface Visit {
  readonly id: string;
  readonly placeName: string;
  /** Local calendar date, YYYY-MM-DD. */
  readonly visitedOn: string;
  readonly note: string | null;
  readonly createdAt: string;
  /** The place from the content library this visit is about, when it was recorded from a place. */
  readonly placeId: string | null;
}

export type VisitIssue = 'NAME_REQUIRED' | 'NAME_TOO_LONG' | 'BAD_DATE' | 'FUTURE_DATE' | 'NOTE_TOO_LONG';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_NAME = 120;
export const MAX_NOTE = 500;

export function validateVisit(
  input: { placeName: string; visitedOn: string; note: string },
  today: string,
): VisitIssue[] {
  const issues: VisitIssue[] = [];
  const name = input.placeName.trim();
  if (name === '') issues.push('NAME_REQUIRED');
  if (name.length > MAX_NAME) issues.push('NAME_TOO_LONG');
  const d = input.visitedOn.trim();
  const parsed = DATE.test(d) ? new Date(`${d}T00:00:00Z`) : null;
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== d) {
    issues.push('BAD_DATE');
  } else if (d > today) {
    issues.push('FUTURE_DATE');
  }
  if (input.note.trim().length > MAX_NOTE) issues.push('NOTE_TOO_LONG');
  return issues;
}

export async function addVisit(
  db: SqlExecutor,
  ownerId: string,
  visit: { id: string; placeName: string; visitedOn: string; note: string; placeId?: string },
  now: string,
  today: string,
): Promise<{ ok: true } | { ok: false; issues: VisitIssue[] }> {
  const issues = validateVisit(visit, today);
  if (issues.length > 0) return { ok: false, issues };
  const note = visit.note.trim();
  await db.runAsync(
    `INSERT INTO local_visits (id, owner_id, place_name, visited_on, note, evidence, created_at, place_id)
     VALUES (?, ?, ?, ?, ?, 'MANUAL', ?, ?)`,
    visit.id,
    ownerId,
    visit.placeName.trim(),
    visit.visitedOn.trim(),
    note === '' ? null : note,
    now,
    visit.placeId ?? null,
  );
  return { ok: true };
}

interface Row {
  id: string;
  place_name: string;
  visited_on: string;
  note: string | null;
  created_at: string;
  place_id: string | null;
}

export async function listVisits(db: SqlExecutor, ownerId: string, limit = 100): Promise<Visit[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT id, place_name, visited_on, note, created_at, place_id FROM local_visits
      WHERE owner_id = ? ORDER BY visited_on DESC, created_at DESC, id LIMIT ?`,
    ownerId,
    Math.min(Math.max(1, limit), 500),
  );
  return rows.map((r) => ({
    id: r.id,
    placeName: r.place_name,
    visitedOn: r.visited_on,
    note: r.note,
    createdAt: r.created_at,
    placeId: r.place_id,
  }));
}

export async function deleteVisit(db: SqlExecutor, ownerId: string, id: string): Promise<boolean> {
  const result = await db.runAsync(`DELETE FROM local_visits WHERE owner_id = ? AND id = ?`, ownerId, id);
  return (result as { changes?: number }).changes === 1;
}
