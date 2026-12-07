/**
 * The seam between the sign-in screens and the account backend (Supabase Auth, this project's own).
 *
 * Phone one-time-code login and sign-up are connected (core/auth/otp-api.ts); the code is delivered on
 * WhatsApp by the Supabase Send-SMS hook (supabase/functions/send-whatsapp-otp). They report
 * "unavailable" when Supabase is not configured. Email + password and Google are not connected: they
 * report `unavailable` and send nothing.
 */
import { accountSession } from '@/core/auth/account-session';
import { accountProfile } from '@/core/identity/account-profile';
import { createOtpApi, type AuthClientLike } from '@/core/auth/otp-api';
import { getSupabase } from '@/core/sync/supabase-client';
import { useIdentityStore } from '@/stores/identity-store';

export type AuthFailure =
  | 'unavailable' | 'invalid' | 'not-registered' | 'rate-limited' | 'network'
  | 'wrong-code' | 'journey-open' | 'storage';
export type AuthResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: AuthFailure; readonly retryAfterSeconds?: number };

const UNAVAILABLE: AuthResult = { ok: false, reason: 'unavailable' };

function api() {
  return createOtpApi(getSupabase()?.auth as unknown as AuthClientLike | undefined);
}

export const authService = {
  async sendOtp(e164Phone: string, intent: 'login' | 'signup' = 'login'): Promise<AuthResult> {
    const r = await api().requestOtp(e164Phone, intent);
    if (r.ok) return { ok: true };
    return { ok: false, reason: r.reason === 'invalid-phone' ? 'invalid' : r.reason };
  },

  /** `profile.name` (sign-up only) is saved to the person's own profile after sign-in succeeds. */
  async verifyOtp(e164Phone: string, code: string, remember: boolean, profile?: { name: string }): Promise<AuthResult> {
    const r = await api().verifyOtp(e164Phone, code);
    if (!r.ok) return { ok: false, reason: r.reason };
    const change = await accountSession.signIn(r.session, remember);
    if (!change.ok) return { ok: false, reason: change.reason };
    if (profile?.name) {
      // Best effort: the account exists either way; the name can be set again later.
      try {
        await getSupabase()?.from('profiles').update({ display_name: profile.name.slice(0, 80) }).eq('id', r.session.userId);
      } catch {
        /* ignored */
      }
    }
    try {
      await accountProfile.save(r.session.userId, { phone: e164Phone, ...(profile?.name ? { name: profile.name } : {}) });
    } catch {
      /* the profile card just shows less */
    }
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
