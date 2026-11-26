import { isRetryableStatus } from './index.ts';

/**
 * What a sync failure means for the outbox:
 *  - `retry`   transient (network, 408, 429, 5xx): try again later with backoff.
 *  - `action`  needs the user or an engineer (sign in again, grant backup consent, conflict,
 *              invalid payload). Never retried automatically, so a bad record cannot loop forever.
 */
export type FailureClass = 'retry' | 'action';

export interface FailureInfo {
  readonly failure: FailureClass;
  /** Stable code stored with the outbox row. Never contains server text, coordinates or tokens. */
  readonly code: string;
  /** i18n key for any user-facing message. */
  readonly messageKey: string;
}

export interface RawFailure {
  /** HTTP status when known; undefined for network errors. */
  readonly status?: number | undefined;
  /** PostgREST / Postgres error code or our RPC exception text (e.g. `42501`, `BATCH_CONFLICT`). */
  readonly code?: string | undefined;
  readonly message?: string | undefined;
}

/**
 * Maps a Supabase/PostgREST failure to an outbox decision. Order matters: the specific, known
 * application errors raised by our own RPCs are recognised before generic status handling.
 */
export function classifyFailure(raw: RawFailure): FailureInfo {
  const text = `${raw.code ?? ''} ${raw.message ?? ''}`;

  if (/CONSENT_REQUIRED/.test(text)) {
    return { failure: 'action', code: 'CONSENT_REQUIRED', messageKey: 'sync.consentRequired' };
  }
  if (/BATCH_CONFLICT/.test(text) || raw.code === '23505') {
    // 23505 = unique violation. For batches it means "same id, different content": a real conflict.
    return { failure: 'action', code: 'CONFLICT', messageKey: 'sync.conflict' };
  }
  if (/BATCH_TOO_LARGE/.test(text) || raw.code === '22023') {
    return { failure: 'action', code: 'INVALID_PAYLOAD', messageKey: 'sync.invalid' };
  }
  if (/SESSION_NOT_FOUND/.test(text) || /row-level security/i.test(text) || raw.code === '42501') {
    return { failure: 'action', code: 'FORBIDDEN', messageKey: 'sync.forbidden' };
  }
  if (
    /AUTH_REQUIRED/.test(text) ||
    raw.status === 401 ||
    raw.code === '28000' ||
    /JWT/i.test(text)
  ) {
    return { failure: 'action', code: 'AUTH_REQUIRED', messageKey: 'sync.signInAgain' };
  }
  if (raw.status === 403) {
    return { failure: 'action', code: 'FORBIDDEN', messageKey: 'sync.forbidden' };
  }
  if (
    raw.status !== undefined &&
    raw.status >= 400 &&
    raw.status < 500 &&
    !isRetryableStatus(raw.status)
  ) {
    return { failure: 'action', code: `HTTP_${raw.status}`, messageKey: 'sync.invalid' };
  }
  if (isRetryableStatus(raw.status)) {
    return {
      failure: 'retry',
      code: raw.status === undefined ? 'NETWORK' : `HTTP_${raw.status}`,
      messageKey: 'sync.willRetry',
    };
  }
  return { failure: 'action', code: 'UNKNOWN', messageKey: 'sync.invalid' };
}
