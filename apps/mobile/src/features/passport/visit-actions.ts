import type { SqlExecutor } from '../../core/storage/migrations.ts';
import { addVisit, type VisitIssue } from './visits-sql.ts';

/**
 * The one copy of "I visited": a visit recorded from a place or temple page is a MANUAL, dated-today
 * entry keyed to the place. Shared by the phone Passport and Town screens and their web counterparts.
 * `visit-service.ts` supplies the real owner, database, clock and id generator.
 */
export interface VisitDeps {
  ownerId(): Promise<string>;
  db(): Promise<SqlExecutor>;
  uuid(): string;
  nowIso(): string;
  /** The device-local calendar day, YYYY-MM-DD. */
  today(): string;
}

export type VisitResult = { ok: true } | { ok: false; issues: VisitIssue[] };

/** Rejects only on storage failure; a refused visit is returned as `{ ok: false }`. */
export async function registerPlaceVisit(deps: VisitDeps, place: { name: string; id: string }): Promise<VisitResult> {
  const ownerId = await deps.ownerId();
  const db = await deps.db();
  const today = deps.today();
  return addVisit(db, ownerId, { id: deps.uuid(), placeName: place.name, visitedOn: today, note: '', placeId: place.id }, deps.nowIso(), today);
}
