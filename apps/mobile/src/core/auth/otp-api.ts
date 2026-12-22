/**
 * Phone one-time-code sign-in through Supabase Auth (the Brij project's own auth; spec AUTH-03:
 * a reviewed auth provider, no custom OTP database). Network only; no storage and no UI.
 *
 * The code is delivered on WhatsApp by a Supabase "Send SMS" hook (supabase/functions/send-whatsapp-otp),
 * so accounts and sessions live in Brij's own Supabase project. Supabase must have the Phone provider
 * enabled and that hook configured (dashboard); until then every call reports a failure.
 *
 * Safety rules encoded here: only the phone number and the code are sent; every failure maps to a
 * small fixed set of reasons (server wording is never shown); nothing about the code is logged.
 */

export interface OtpSession {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly userId: string;
}

export type RequestOtpOutcome =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'invalid-phone' | 'not-registered' | 'rate-limited' | 'network' | 'unavailable';
      readonly retryAfterSeconds?: number;
    };

export type VerifyOtpOutcome =
  | { readonly ok: true; readonly session: OtpSession }
  | { readonly ok: false; readonly reason: 'wrong-code' | 'network' | 'unavailable' };

/** The few Supabase auth calls used, so tests can supply a fake. */
export interface AuthClientLike {
  signInWithOtp(args: {
    phone: string;
    options: { shouldCreateUser: boolean; channel?: 'sms' | 'whatsapp' };
  }): Promise<{ error: AuthErrorLike | null }>;
  verifyOtp(args: { phone: string; token: string; type: 'sms' }): Promise<{
    data: { session: { access_token: string; refresh_token: string; user: { id: string } | null } | null };
    error: AuthErrorLike | null;
  }>;
}

export interface AuthErrorLike {
  readonly message?: string;
  readonly status?: number;
  readonly code?: string;
  readonly name?: string;
}

function isNetwork(e: AuthErrorLike): boolean {
  return e.name === 'AuthRetryableFetchError' || e.status === 0 || (e.status === undefined && /fetch|network/i.test(e.message ?? ''));
}

export function createOtpApi(client: AuthClientLike | undefined) {
  return {
    /** `login` never creates an account; `signup` creates it when the code is confirmed (an existing number just signs in). */
    async requestOtp(phoneE164: string, intent: 'login' | 'signup'): Promise<RequestOtpOutcome> {
      if (!client) return { ok: false, reason: 'unavailable' };
      try {
        const { error } = await client.signInWithOtp({
          phone: phoneE164,
          options: { shouldCreateUser: intent === 'signup' },
        });
        if (!error) return { ok: true };
        if (isNetwork(error)) return { ok: false, reason: 'network' };
        const code = error.code ?? '';
        if (error.status === 429 || code === 'over_request_rate_limit' || code === 'over_sms_send_rate_limit') {
          return { ok: false, reason: 'rate-limited' };
        }
        if (code === 'otp_disabled' || code === 'user_not_found' || code === 'signup_disabled' || /signups? not allowed/i.test(error.message ?? '')) {
          return { ok: false, reason: 'not-registered' };
        }
        if (code === 'validation_failed') return { ok: false, reason: 'invalid-phone' };
        return { ok: false, reason: 'unavailable' };
      } catch {
        return { ok: false, reason: 'network' };
      }
    },

    /** Check the code. Succeeds only with a complete session. */
    async verifyOtp(phoneE164: string, code: string): Promise<VerifyOtpOutcome> {
      if (!client) return { ok: false, reason: 'unavailable' };
      try {
        const { data, error } = await client.verifyOtp({ phone: phoneE164, token: code, type: 'sms' });
        if (error) {
          if (isNetwork(error)) return { ok: false, reason: 'network' };
          const c = error.code ?? '';
          if (c === 'otp_expired' || c === 'validation_failed' || error.status === 400 || error.status === 401 || error.status === 403) {
            return { ok: false, reason: 'wrong-code' };
          }
          return { ok: false, reason: 'unavailable' };
        }
        const s = data.session;
        if (s && s.access_token && s.refresh_token && s.user?.id) {
          return { ok: true, session: { accessToken: s.access_token, refreshToken: s.refresh_token, userId: s.user.id } };
        }
        return { ok: false, reason: 'unavailable' };
      } catch {
        return { ok: false, reason: 'network' };
      }
    },
  } as const;
}
