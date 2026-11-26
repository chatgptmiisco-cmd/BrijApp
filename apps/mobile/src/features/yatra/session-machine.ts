/**
 * Yatra recording state machine (spec §7.3). Pure.
 *
 * Recording state is SEPARATE from sync state. Every transition is persisted before the UI shows
 * it. State alone is never proof that recording continued: after a relaunch, `recoverOnLaunch`
 * checks whether the OS task is actually still running before trusting `RECORDING`.
 */

export const SESSION_STATES = [
  'PREPARING',
  'RECORDING',
  'PAUSED',
  'INTERRUPTED',
  'FINISHING',
  'SAVED_LOCAL',
] as const;
export type SessionState = (typeof SESSION_STATES)[number];

/** States in which a journey is still open (at most one per owner, enforced by the database). */
export const ACTIVE_STATES: readonly SessionState[] = [
  'PREPARING',
  'RECORDING',
  'PAUSED',
  'INTERRUPTED',
  'FINISHING',
];

export type SessionEvent =
  | 'READY' // durable session + native task registered
  | 'PAUSE'
  | 'RESUME'
  | 'INTERRUPT' // task failure / permission loss / detected gap
  | 'FINISH'
  | 'FINALIZED';

const TABLE: Readonly<Record<SessionState, Partial<Record<SessionEvent, SessionState>>>> = {
  PREPARING: { READY: 'RECORDING' },
  RECORDING: { PAUSE: 'PAUSED', INTERRUPT: 'INTERRUPTED', FINISH: 'FINISHING' },
  PAUSED: { RESUME: 'RECORDING', FINISH: 'FINISHING' },
  INTERRUPTED: { RESUME: 'RECORDING', FINISH: 'FINISHING' },
  FINISHING: { FINALIZED: 'SAVED_LOCAL' },
  SAVED_LOCAL: {},
};

export class InvalidTransitionError extends Error {
  readonly from: SessionState;
  readonly event: SessionEvent;
  constructor(from: SessionState, event: SessionEvent) {
    super(`Invalid transition ${from} --${event}-->`);
    this.name = 'InvalidTransitionError';
    this.from = from;
    this.event = event;
  }
}

export function transition(from: SessionState, event: SessionEvent): SessionState {
  const to = TABLE[from][event];
  if (!to) throw new InvalidTransitionError(from, event);
  return to;
}

export function canTransition(from: SessionState, event: SessionEvent): boolean {
  return TABLE[from][event] !== undefined;
}

/** Discarding is allowed from any open state except an in-flight finalisation. */
export function canDiscard(state: SessionState): boolean {
  return state === 'RECORDING' || state === 'PAUSED' || state === 'INTERRUPTED';
}

export type RecoveryAction =
  /** Nothing was recorded yet: remove the orphan row. */
  | { readonly kind: 'discard-empty' }
  /** The task really is still delivering fixes: carry on. */
  | { readonly kind: 'keep'; readonly state: SessionState }
  /** The process/task died: label the gap honestly and let the user resume, finish or discard. */
  | { readonly kind: 'mark-interrupted' }
  /** Finalisation was interrupted: finish it (idempotent). */
  | { readonly kind: 'resume-finalize' };

/**
 * Decide what to do with a persisted open session after the app starts. `osTaskRunning` is whether
 * the native location task is still registered; a persisted RECORDING without it means delivery
 * stopped (process killed, battery restriction, force-stop, reboot) and the gap must be labelled.
 */
export function recoverOnLaunch(input: {
  state: SessionState;
  acceptedCount: number;
  osTaskRunning: boolean;
}): RecoveryAction {
  switch (input.state) {
    case 'PREPARING':
      return input.acceptedCount === 0 ? { kind: 'discard-empty' } : { kind: 'mark-interrupted' };
    case 'RECORDING':
      return input.osTaskRunning
        ? { kind: 'keep', state: 'RECORDING' }
        : { kind: 'mark-interrupted' };
    case 'PAUSED':
    case 'INTERRUPTED':
      return { kind: 'keep', state: input.state };
    case 'FINISHING':
      return { kind: 'resume-finalize' };
    case 'SAVED_LOCAL':
      return { kind: 'keep', state: 'SAVED_LOCAL' };
  }
}
