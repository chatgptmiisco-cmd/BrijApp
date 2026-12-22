/**
 * Email + password accounts through Supabase Auth (same project and sessions as phone and Google sign-in).
 * Network only; no storage and no UI.
 *
 * Forgot password uses a 6-digit code from the recovery email, typed in the app (no web link, no deep link):
 * Supabase's "Reset Password" email template must show `{{ .Token }}` (docs/EMAIL_PASSWORD_SETUP.md).
 *
 * Every failure maps to a small fixed set of reasons (server wording is never shown); passwords and codes are never logged.
 */
import type { OtpSession } from './otp-api';

interface ErrorLike {
  readonly message?: string;
  readonly status?: number;
  readonly code?: string;
  readonly name?: string;
}
interface SessionLike {
  readonly access_token: string;
  readonly refresh_token: string;
  readonly user: { id: string } | null;
}

/** The few Supabase auth calls used, so tests can supply a fake. */
export interface EmailAuthClientLike {
  signInWithPassword(a: { email: string; password: string }): Promise<{ data: { session: SessionLike | null }; error: ErrorLike | null }>;
  signUp(a: { email: string; password: string; options?: { data?: Record<string, unknown> } }): Promise<{
    data: { session: SessionLike | null; user: { id: string; identities?: readonly unknown[] | null } | null };
    error: ErrorLike | null;
  }>;
  resetPasswordForEmail(email: string): Promise<{ error: ErrorLike | null }>;
  verifyOtp(a: { email: string; token: string; type: 'recovery' }): Promise<{ data: { session: SessionLike | null }; error: ErrorLike | null }>;
  updateUser(a: { password: string }): Promise<{ error: ErrorLike | null }>;
}

export type EmailFailure =
  | 'wrong-password' | 'email-unconfirmed' | 'already-registered' | 'weak-password'
  | 'rate-limited' | 'network' | 'wrong-code' | 'unavailable';

export type EmailSessionOutcome =
  | { readonly ok: true; readonly session: OtpSession }
  | { readonly ok: false; readonly reason: EmailFailure | 'confirm-email' };
export type EmailSimpleOutcome = { readonly ok: true } | { readonly ok: false; readonly reason: EmailFailure };

function isNetwork(e: ErrorLike): boolean {
  return e.name === 'AuthRetryableFetchError' || e.status === 0 || (e.status === undefined && /fetch|network/i.test(e.message ?? ''));
}

function toSession(s: SessionLike | null): OtpSession | null {
  return s && s.access_token && s.refresh_token && s.user?.id
    ? { accessToken: s.access_token, refreshToken: s.refresh_token, userId: s.user.id }
    : null;
}

function mapError(e: ErrorLike): EmailFailure {
  if (isNetwork(e)) return 'network';
  const c = e.code ?? '';
  if (e.status === 429 || c === 'over_request_rate_limit' || c === 'over_email_send_rate_limit') return 'rate-limited';
  if (c === 'invalid_credentials') return 'wrong-password';
  if (c === 'email_not_confirmed') return 'email-unconfirmed';
  if (c === 'user_already_exists' || c === 'email_exists') return 'already-registered';
  if (c === 'weak_password') return 'weak-password';
  if (c === 'otp_expired') return 'wrong-code';
  return 'unavailable';
}

export function createEmailApi(client: EmailAuthClientLike | undefined) {
  return {
    async signIn(email: string, password: string): Promise<EmailSessionOutcome> {
      if (!client) return { ok: false, reason: 'unavailable' };
      try {
        const { data, error } = await client.signInWithPassword({ email, password });
        if (error) return { ok: false, reason: mapError(error) };
        const session = toSession(data.session);
        return session ? { ok: true, session } : { ok: false, reason: 'unavailable' };
      } catch {
        return { ok: false, reason: 'network' };
      }
    },

    /** Creates the account. With "Confirm email" on in Supabase there is no session yet: `confirm-email`. */
    async signUp(email: string, password: string, name: string): Promise<EmailSessionOutcome> {
      if (!client) return { ok: false, reason: 'unavailable' };
      try {
        const { data, error } = await client.signUp({ email, password, options: { data: { full_name: name.slice(0, 80) } } });
        if (error) return { ok: false, reason: mapError(error) };
        // With email confirmation on, Supabase hides that an address exists: it returns a user with no identities.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          return { ok: false, reason: 'already-registered' };
        }
        const session = toSession(data.session);
        if (session) return { ok: true, session };
        return data.user ? { ok: false, reason: 'confirm-email' } : { ok: false, reason: 'unavailable' };
      } catch {
        return { ok: false, reason: 'network' };
      }
    },

    /** Sends the recovery email. An unknown address looks the same as a known one (no account enumeration). */
    async requestReset(email: string): Promise<EmailSimpleOutcome> {
      if (!client) return { ok: false, reason: 'unavailable' };
      try {
        const { error } = await client.resetPasswordForEmail(email);
        return error ? { ok: false, reason: mapError(error) } : { ok: true };
      } catch {
        return { ok: false, reason: 'network' };
      }
    },

    /** Checks the emailed code, then sets the new password. Returns the signed-in session. */
    async confirmReset(email: string, code: string, newPassword: string): Promise<EmailSessionOutcome> {
      if (!client) return { ok: false, reason: 'unavailable' };
      try {
        const verified = await client.verifyOtp({ email, token: code, type: 'recovery' });
        if (verified.error) {
          const r = mapError(verified.error);
          return { ok: false, reason: r === 'unavailable' ? 'wrong-code' : r };
        }
        const session = toSession(verified.data.session);
        if (!session) return { ok: false, reason: 'wrong-code' };
        const { error } = await client.updateUser({ password: newPassword });
        if (error) return { ok: false, reason: mapError(error) };
        return { ok: true, session };
      } catch {
        return { ok: false, reason: 'network' };
      }
    },
  } as const;
}
