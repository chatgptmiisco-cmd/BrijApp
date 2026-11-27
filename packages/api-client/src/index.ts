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

export * from './retry.ts';
export * from './classify.ts';
export * from './flags.ts';
