/**
 * The seam between the sign-in screens and the account server.
 *
 * Phone one-time-code login and sign-up are connected (core/auth/otp-api.ts) to Kundali AI's WhatsApp
 * OTP service, used as is (owner decision). The server address comes from EXPO_PUBLIC_AUTH_API_BASE_URL;
 * without it every call reports "unavailable". Email + password and Google are not connected: they
 * report `unavailable` and send nothing.
 */
import { authApiBaseUrl } from '@/core/auth/auth-config';
import { accountSession } from '@/core/auth/account-session';
import { createOtpApi } from '@/core/auth/otp-api';
import { useIdentityStore } from '@/stores/identity-store';

export type AuthFailure =
  | 'unavailable' | 'invalid' | 'not-registered' | 'already-registered' | 'rate-limited' | 'network'
  | 'wrong-code' | 'deactivated' | 'journey-open' | 'storage';
export type AuthResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: AuthFailure; readonly retryAfterSeconds?: number };

const UNAVAILABLE: AuthResult = { ok: false, reason: 'unavailable' };
const otpApi = createOtpApi({ baseUrl: authApiBaseUrl });

export const authService = {
  async sendOtp(e164Phone: string, intent: 'login' | 'signup' = 'login'): Promise<AuthResult> {
    const r = await otpApi.requestOtp(e164Phone, intent);
    if (r.ok) return { ok: true };
    const reason = r.reason === 'invalid-phone' ? 'invalid' : r.reason;
    return r.retryAfterSeconds ? { ok: false, reason, retryAfterSeconds: r.retryAfterSeconds } : { ok: false, reason };
  },

  /** `profile` (sign-up only) is sent with the code; the server applies it only to a new account. */
  async verifyOtp(
    e164Phone: string,
    code: string,
    remember: boolean,
    profile?: { name: string; email?: string },
  ): Promise<AuthResult> {
    const r = await otpApi.verifyOtp(e164Phone, code, profile);
    if (!r.ok) return { ok: false, reason: r.reason };
    const change = await accountSession.signIn(r.session, remember);
    if (!change.ok) return { ok: false, reason: change.reason };
    await useIdentityStore.getState().hydrate(); // owner changed: reload owner-scoped stores
    return { ok: true };
  },

  signInWithEmail(_email: string, _password: string): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
  signInWithGoogle(): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
  requestPasswordReset(_email: string): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
} as const;
