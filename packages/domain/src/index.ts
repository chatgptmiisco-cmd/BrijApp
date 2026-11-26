/**
 * Pure domain vocabulary shared by features. No React, Expo or storage imports allowed here.
 * Concrete entities are added by the phase that implements them, from the canonical V2 entities in
 * docs/PRODUCT_SPEC.md (sections 13 and 28). Do not introduce alias entities (`journeys`, `ngos`...).
 */

export type AppEnvironment = 'local' | 'staging' | 'production';

/** Local data partition: a guest device owner, or an authenticated account. */
export type OwnerKind = 'guest' | 'account';

export interface OwnerRef {
  readonly kind: OwnerKind;
  /** Guest: locally generated UUID. Account: the Supabase auth user id. Never a fabricated user. */
  readonly id: string;
}

/** The six product modules. Used for feature flags and navigation, not for authorisation. */
export const MODULES = ['yatra', 'shravan', 'passport', 'sankalp', 'parivar', 'seva'] as const;
export type ModuleId = (typeof MODULES)[number];

/** Sync state of a local record, kept separate from its business state (spec §7.3). */
export const SYNC_STATES = [
  'LOCAL_ONLY',
  'PENDING',
  'SYNCING',
  'SYNCED',
  'RETRYABLE_ERROR',
  'ACTION_REQUIRED',
] as const;
export type SyncState = (typeof SYNC_STATES)[number];
