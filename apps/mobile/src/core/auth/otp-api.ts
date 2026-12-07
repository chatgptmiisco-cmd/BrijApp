/**
 * Client for the account server's phone one-time-code endpoints (Kundali AI's WhatsApp OTP service,
 * used as is). Network only; no storage and no UI.
 *
 * Safety rules encoded here:
 *  - Only the phone number, the code and (sign-up) the typed name/email are sent.
 *  - A `dev_code` in a response (a server in test mode) is IGNORED: a code shown by the server is not
 *    proof the person owns the number, so it is never used or displayed.
 *  - Every failure maps to a small fixed set of reasons; server wording is never shown to people.
 *  - Requests time out, and nothing about the code is logged.
 */

export interface OtpSession {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly userId: string;
}

export type RequestOtpOutcome =
  | { readonly ok: true; readonly expiresInSeconds: number }
  | {
      readonly ok: false;
      readonly reason: 'invalid-phone' | 'not-registered' | 'already-registered' | 'rate-limited' | 'network' | 'unavailable';
      readonly retryAfterSeconds?: number;
    };

export type VerifyOtpOutcome =
  | { readonly ok: true; readonly session: OtpSession }
  | {
      readonly ok: false;
      readonly reason: 'wrong-code' | 'not-registered' | 'deactivated' | 'network' | 'unavailable';
    };

export interface OtpApiOptions {
  readonly baseUrl: string | null;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 15_000;

async function post(
  options: OtpApiOptions,
  path: string,
  body: unknown,
): Promise<{ status: number; json: unknown; retryAfter: number | undefined } | 'network'> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const response = await (options.fetchImpl ?? fetch)(`${options.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let json: unknown = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }
    const retry = Number(response.headers.get('Retry-After'));
    return { status: response.status, json, retryAfter: Number.isFinite(retry) && retry > 0 ? retry : undefined };
  } catch {
    return 'network';
  } finally {
    clearTimeout(timer);
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

export function createOtpApi(options: OtpApiOptions) {
  return {
    /** Ask the server to send a code. `login` refuses numbers with no account; `signup` refuses existing ones. */
    async requestOtp(phoneE164: string, intent: 'login' | 'signup'): Promise<RequestOtpOutcome> {
      if (!options.baseUrl) return { ok: false, reason: 'unavailable' };
      const result = await post(options, '/auth/otp/request', { phone: phoneE164, intent });
      if (result === 'network') return { ok: false, reason: 'network' };
      switch (result.status) {
        case 200: {
          const seconds = asRecord(result.json).expires_in_seconds;
          return { ok: true, expiresInSeconds: typeof seconds === 'number' && seconds > 0 ? seconds : 300 };
        }
        case 400:
        case 422:
          return { ok: false, reason: 'invalid-phone' };
        case 404:
          return { ok: false, reason: 'not-registered' };
        case 409:
          return { ok: false, reason: 'already-registered' };
        case 429:
          return { ok: false, reason: 'rate-limited', ...(result.retryAfter ? { retryAfterSeconds: result.retryAfter } : {}) };
        default:
          return { ok: false, reason: 'unavailable' };
      }
    },

    /**
     * Check the code. For login send no profile. For sign-up send the name (and optional email) the
     * person typed; the server applies them only when it creates a new account.
     */
    async verifyOtp(
      phoneE164: string,
      code: string,
      profile?: { readonly name: string; readonly email?: string },
    ): Promise<VerifyOtpOutcome> {
      if (!options.baseUrl) return { ok: false, reason: 'unavailable' };
      const body: Record<string, string> = { phone: phoneE164, code };
      if (profile) {
        body.name = profile.name;
        if (profile.email) body.email = profile.email;
      }
      const result = await post(options, '/auth/otp/verify', body);
      if (result === 'network') return { ok: false, reason: 'network' };
      const json = asRecord(result.json);
      switch (result.status) {
        case 200: {
          const { access_token: access, refresh_token: refresh, user_id: userId } = json;
          if (typeof access === 'string' && typeof refresh === 'string' && typeof userId === 'string' && access && refresh && userId) {
            return { ok: true, session: { accessToken: access, refreshToken: refresh, userId } };
          }
          return { ok: false, reason: 'unavailable' };
        }
        case 401: {
          const detail = typeof json.detail === 'string' ? json.detail.toLowerCase() : '';
          return { ok: false, reason: detail.includes('deactivated') ? 'deactivated' : 'wrong-code' };
        }
        case 404:
          return { ok: false, reason: 'not-registered' };
        case 400:
        case 422:
          return { ok: false, reason: 'wrong-code' };
        default:
          return { ok: false, reason: 'unavailable' };
      }
    },
  } as const;
}
