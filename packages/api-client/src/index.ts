/**
 * API contract primitives from Master Specification §14.1. Typed transport against the Supabase
 * backend is added in Phase 04; Phase 01 fixes the error envelope and retry classification so every
 * later feature handles failures the same way.
 */

export interface ApiErrorBody {
  readonly code: string;
  /** i18n key; the UI localises it. Never display raw server text or stack traces. */
  readonly messageKey: string;
  readonly retryable: boolean;
  readonly requestId?: string;
}

export interface ApiErrorEnvelope {
  readonly error: ApiErrorBody;
}

export function isApiErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const e = (value as { error: unknown }).error;
  if (typeof e !== 'object' || e === null) return false;
  const body = e as Record<string, unknown>;
  return (
    typeof body.code === 'string' &&
    typeof body.messageKey === 'string' &&
    typeof body.retryable === 'boolean'
  );
}

/**
 * Whether a failed request may be retried automatically (capped, with jitter) per spec §14.3.
 * Network failure (status undefined), 408, 429 and 5xx are retryable; validation, auth, ownership
 * and conflict errors need user or engineering action.
 */
export function isRetryableStatus(status: number | undefined): boolean {
  if (status === undefined) return true;
  return status === 408 || status === 429 || status >= 500;
}

/** Exponential backoff with full jitter. `random` is injectable for deterministic checks. */
export function backoffDelayMs(
  attempt: number,
  options: { baseMs?: number; maxMs?: number; random?: () => number } = {},
): number {
  const { baseMs = 1000, maxMs = 5 * 60 * 1000, random = Math.random } = options;
  const exp = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt));
  return Math.floor(random() * exp);
}

export * from './classify.ts';
export * from './flags.ts';
