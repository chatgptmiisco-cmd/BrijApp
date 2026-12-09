/**
 * Consent ledger logic (AUTH-04, spec §15.2). Pure and storage-free.
 *
 * Every grant or withdrawal is an APPEND-ONLY event with the notice version it was given under.
 * The current state of a purpose is simply its most recent event; no event is ever edited. A
 * purpose with no event is NOT granted: nothing optional is ever on by default, and core spiritual
 * features never depend on any optional purpose.
 */

export const CONSENT_PURPOSES = [
  /** Optional, first-party, aggregate product measurement. */
  'analytics',
  /** Optional promotional messages. Never bundled with anything else. */
  'marketing',
  /** Optional cloud backup of journeys/records (precise routes stay on device unless enabled). */
  'cloud_backup',
  /** Showing the user's chosen hometown on a community profile. */
  'hometown_sharing',
  /** Sending a recording to the studio (AI processing) to make a song. Per request flow, never bundled. */
  'bhajan_ai',
] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

export type ConsentAction = 'grant' | 'withdraw';

export interface ConsentEvent {
  readonly id: string;
  readonly purpose: ConsentPurpose;
  readonly action: ConsentAction;
  /** Version of the notice text shown when the choice was made. */
  readonly noticeVersion: string;
  /** Where the choice was made, e.g. 'settings'. */
  readonly source: string;
  /** ISO-8601 UTC. */
  readonly occurredAt: string;
}

export function isConsentPurpose(value: unknown): value is ConsentPurpose {
  return typeof value === 'string' && (CONSENT_PURPOSES as readonly string[]).includes(value);
}

export type ConsentState = Readonly<Record<ConsentPurpose, boolean>>;

export const NO_CONSENT: ConsentState = {
  analytics: false,
  marketing: false,
  cloud_backup: false,
  hometown_sharing: false,
  bhajan_ai: false,
};

/**
 * Fold events into the current state. Events are ordered by time, then id, so replaying the same
 * set (including duplicates delivered twice by a retry) always gives the same answer.
 */
export function foldConsent(events: readonly ConsentEvent[]): ConsentState {
  const ordered = [...events].sort((a, b) =>
    a.occurredAt === b.occurredAt
      ? a.id.localeCompare(b.id)
      : a.occurredAt.localeCompare(b.occurredAt),
  );
  const state: Record<ConsentPurpose, boolean> = { ...NO_CONSENT };
  for (const e of ordered) state[e.purpose] = e.action === 'grant';
  return state;
}

/** True only if the purpose is currently granted. Gate every optional processing on this. */
export function isGranted(state: ConsentState, purpose: ConsentPurpose): boolean {
  return state[purpose] === true;
}
