import { decideMerge, type MergeDecision, type MergeJournalEntry } from '../identity/merge.ts';

/**
 * Who owns local data after a sign-in or sign-out (AUTH-06, AUTH-07, INT-06, INT-16). Pure.
 *
 * Rules enforced:
 *  - Signing in from a GUEST owner switches to the account owner; the guest's records are only ever
 *    moved by an explicit, confirmed, idempotent merge (never automatically).
 *  - Signing in as a DIFFERENT account on the same phone never merges one account into another and
 *    never reads the previous account's local records: they stay under their own owner id.
 *  - Signing out returns to the device's guest owner. Nothing is deleted by signing out.
 *  - Every change runs the registered teardowns first (stop location task, audio, sync, caches).
 */

export type OwnerKind = 'guest' | 'account';

export interface CurrentOwner {
  readonly id: string;
  readonly kind: OwnerKind;
}

export type SignInPlan =
  | {
      readonly reason: 'sign-in';
      readonly toOwnerId: string;
      /** Guest records can be offered for merge; undefined when there is nothing to merge. */
      readonly merge: MergeDecision | undefined;
    }
  | {
      readonly reason: 'account-switch';
      readonly toOwnerId: string;
      /** Account-to-account merges are never offered. */
      readonly merge: undefined;
    }
  | { readonly reason: 'already-signed-in'; readonly toOwnerId: string; readonly merge: undefined };

export function planSignIn(input: {
  current: CurrentOwner;
  accountUserId: string;
  guestHasRecords: boolean;
  userConfirmedMerge: boolean;
  journal: MergeJournalEntry | undefined;
}): SignInPlan {
  const { current, accountUserId } = input;
  if (current.id === accountUserId) {
    return { reason: 'already-signed-in', toOwnerId: accountUserId, merge: undefined };
  }
  if (current.kind === 'account') {
    return { reason: 'account-switch', toOwnerId: accountUserId, merge: undefined };
  }
  // guest -> account: offer a merge only when the guest actually has records (or an unfinished merge)
  const needsMerge = input.guestHasRecords || input.journal !== undefined;
  return {
    reason: 'sign-in',
    toOwnerId: accountUserId,
    merge: needsMerge
      ? decideMerge({
          fromOwnerId: current.id,
          toOwnerId: accountUserId,
          userConfirmed: input.userConfirmedMerge,
          existing: input.journal,
        })
      : undefined,
  };
}

export interface SignOutPlan {
  readonly reason: 'sign-out';
  /** The device's own guest owner (created once, kept forever); never a new random owner. */
  readonly toOwnerId: string;
}

export function planSignOut(input: {
  current: CurrentOwner;
  deviceGuestOwnerId: string;
}): SignOutPlan | { readonly reason: 'already-guest' } {
  if (input.current.kind === 'guest') return { reason: 'already-guest' };
  return { reason: 'sign-out', toOwnerId: input.deviceGuestOwnerId };
}
