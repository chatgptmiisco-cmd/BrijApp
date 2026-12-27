import type { MigrationDb } from '../../core/storage/migrations.ts';
import { parseKm, parseManualDate } from './format.ts';
import type { Completion } from './yatra-persistence.ts';
import { createManualSession, deleteSaved, updateMeta } from './yatra-persistence.ts';
import { photoFileNames } from './media-sql.ts';

/**
 * The one copy of the journey save / manual-entry / delete sequences, shared by the phone screens and
 * the web screens. Everything with a side effect outside the database is injected, so the order of
 * steps is testable without React Native; `journey-service.ts` supplies the real collaborators.
 */
export interface JourneyActionDeps {
  ownerId(): Promise<string>;
  db(): Promise<MigrationDb>;
  nowIso(): string;
  uuid(): string;
}

/** Review and save a just-finished journey: stop the recorder, then store name, completion and note. */
export async function saveReviewedJourney<O extends { id: string; name: string }>(
  deps: JourneyActionDeps & {
    finish(open: O, completion: Completion): Promise<unknown>;
    onCompleted(): void;
    afterSave(): Promise<void>;
  },
  open: O,
  input: { name: string; note: string; completion: Completion },
): Promise<void> {
  await deps.finish(open, input.completion);
  if (input.completion === 'completed') deps.onCompleted();
  const owner = await deps.ownerId();
  const db = await deps.db();
  await updateMeta(
    db,
    owner,
    open.id,
    { name: input.name.trim() || open.name, completion: input.completion, note: input.note.trim() || null },
    deps.nowIso(),
  );
  await deps.afterSave();
}

export type ManualJourneyInput = {
  name: string;
  day: string;
  month: string;
  year: string;
  distance: string;
  note: string;
  completion: Completion;
  defaultName: string;
  today: string;
};

export type ManualJourneyCheck =
  | { ok: true; date: string; km: number }
  | { ok: false; dateInvalid: boolean; distanceInvalid: boolean };

/** Field validation for a hand-entered journey. */
export function checkManualJourney(i: Pick<ManualJourneyInput, 'day' | 'month' | 'year' | 'distance' | 'today'>): ManualJourneyCheck {
  const date = parseManualDate(i.day, i.month, i.year, i.today);
  const km = parseKm(i.distance);
  if (date && km !== null) return { ok: true, date, km };
  return { ok: false, dateInvalid: !date, distanceInvalid: km === null };
}

/** Stores a hand-entered journey. A manual date has no time of day, so it is kept exactly as entered (UTC midnight). */
export async function saveManualJourney(
  deps: JourneyActionDeps & { afterSave(): Promise<void> },
  checked: { date: string; km: number },
  i: Pick<ManualJourneyInput, 'name' | 'note' | 'completion' | 'defaultName'>,
): Promise<void> {
  const owner = await deps.ownerId();
  const db = await deps.db();
  await createManualSession(db, {
    id: deps.uuid(),
    ownerId: owner,
    name: i.name.trim() || i.defaultName,
    startedAt: `${checked.date}T00:00:00.000Z`,
    distanceKm: checked.km,
    completion: i.completion,
    note: i.note.trim() || null,
    timezone: 'UTC',
    now: deps.nowIso(),
  });
  await deps.afterSave();
}

/** Deletes a saved journey and its Sankalp credit; photo files are collected first and removed only when the records went. */
export async function deleteJourney(
  deps: JourneyActionDeps & { deletePhotoFiles(ownerId: string, files: readonly string[]): void; afterDelete(): Promise<void> },
  journeyId: string,
): Promise<void> {
  const owner = await deps.ownerId();
  const db = await deps.db();
  const photoFiles = await photoFileNames(db, owner, journeyId);
  if (await deleteSaved(db, owner, journeyId)) deps.deletePhotoFiles(owner, photoFiles);
  await deps.afterDelete();
}
