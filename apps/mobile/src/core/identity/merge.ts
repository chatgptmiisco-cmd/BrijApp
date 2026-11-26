/**
 * Guest-to-account merge decisions (AUTH-06, AUTH-T03, INT-06). Pure.
 *
 * Rules enforced here: a merge never happens without the user's explicit confirmation; it is
 * idempotent (a completed pair is never merged twice); and an interrupted merge is resumed, not
 * restarted, so records are never duplicated. The actual record moves are implemented per feature
 * (Yatra, Passport, Sankalp...) as each is built, all driven by this decision and the journal.
 */

export type MergeState = 'STARTED' | 'COMPLETED' | 'FAILED';

export interface MergeJournalEntry {
  readonly id: string;
  readonly fromOwnerId: string;
  readonly toOwnerId: string;
  readonly state: MergeState;
}

export type MergeDecision =
  | { readonly action: 'needs-confirmation' }
  | { readonly action: 'start' }
  | { readonly action: 'resume'; readonly journalId: string }
  | { readonly action: 'skip-already-merged' };

export function decideMerge(input: {
  fromOwnerId: string;
  toOwnerId: string;
  userConfirmed: boolean;
  existing: MergeJournalEntry | undefined;
}): MergeDecision {
  const { fromOwnerId, toOwnerId, userConfirmed, existing } = input;
  if (fromOwnerId === toOwnerId) {
    throw new RangeError('Cannot merge an owner into itself');
  }
  if (existing && (existing.fromOwnerId !== fromOwnerId || existing.toOwnerId !== toOwnerId)) {
    throw new RangeError('Journal entry does not belong to this owner pair');
  }
  if (existing?.state === 'COMPLETED') return { action: 'skip-already-merged' };
  if (!userConfirmed) return { action: 'needs-confirmation' };
  return existing ? { action: 'resume', journalId: existing.id } : { action: 'start' };
}
