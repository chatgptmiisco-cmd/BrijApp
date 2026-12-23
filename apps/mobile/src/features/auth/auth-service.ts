/**
 * The seam between the sign-in screens and the account backend (Supabase Auth, this project's own).
 *
 * Phone one-time-code login and sign-up are connected (core/auth/otp-api.ts); the code is delivered on
 * WhatsApp by the Supabase Send-SMS hook (supabase/functions/send-whatsapp-otp). They report
 * "unavailable" when Supabase is not configured. Google sign-in is connected (core/auth/google-api.ts; the Google
 * client IDs come from the Firebase project). Email + password is connected too (core/auth/email-api.ts): log in, sign up and forgot password (6-digit emailed code).
 */
import { track } from '@/core/analytics/analytics-runtime';
import { accountSession } from '@/core/auth/account-session';
import { accountProfile } from '@/core/identity/account-profile';
import { createOtpApi, type AuthClientLike, type OtpSession } from '@/core/auth/otp-api';
import { createEmailApi, type EmailAuthClientLike } from '@/core/auth/email-api';
import { createGoogleApi, type IdTokenAuthClientLike } from '@/core/auth/google-api';
import { getGoogleConfig, getGoogleSdk } from '@/core/auth/google-sdk';
import { createAppleApi, type AppleIdTokenAuthClientLike } from '@/core/auth/apple-api';
import { getAppleSdk } from '@/core/auth/apple-sdk';
import { getSupabase } from '@/core/sync/supabase-client';
import { useIdentityStore } from '@/stores/identity-store';

export type AuthFailure =
  | 'unavailable' | 'invalid' | 'not-registered' | 'rate-limited' | 'network'
  | 'wrong-code' | 'journey-open' | 'storage' | 'cancelled'
  | 'wrong-password' | 'email-unconfirmed' | 'already-registered' | 'weak-password' | 'confirm-email';
export type AuthResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: AuthFailure; readonly retryAfterSeconds?: number };

function emailApi() {
  return createEmailApi(getSupabase()?.auth as unknown as EmailAuthClientLike | undefined);
}

/** Keeps a name the person already saved; otherwise uses `providerName` (typed at sign-up, or from Google). Best effort. */
async function syncName(userId: string, providerName: string | null): Promise<void> {
  try {
    const table = getSupabase()?.from('profiles');
    let name: string | null = null;
    if (table) {
      const { data } = await table.select('display_name').eq('id', userId).maybeSingle();
      name = (data as { display_name?: string | null } | null)?.display_name ?? null;
      if (!name && providerName) {
        name = providerName.slice(0, 80);
        await table.update({ display_name: name }).eq('id', userId);
      }
    }
    if (name) await accountProfile.setName(userId, name);
  } catch {
    /* the account exists either way and the name can be added in Edit profile */
  }
}

async function finishEmailSession(
  r: { ok: true; session: OtpSession } | { ok: false; reason: AuthFailure },
  remember: boolean,
  name: string | null,
): Promise<AuthResult> {
  if (!r.ok) return { ok: false, reason: r.reason };
  const change = await accountSession.signIn(r.session, remember);
  if (!change.ok) return { ok: false, reason: change.reason };
  await syncName(r.session.userId, name);
  await useIdentityStore.getState().hydrate(); // owner changed: reload owner-scoped stores
  return { ok: true };
}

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
    // The name lives in the person's own Supabase profile row. Typed at sign-up: save it there. Logging
    // in: read it back, so a name given at sign-up shows on this phone too.
    let name = profile?.name;
    try {
      const table = getSupabase()?.from('profiles');
      if (table && name) {
        await table.update({ display_name: name.slice(0, 80) }).eq('id', r.session.userId);
      } else if (table) {
        const { data } = await table.select('display_name').eq('id', r.session.userId).maybeSingle();
        const saved = (data as { display_name?: string | null } | null)?.display_name;
        if (saved) name = saved;
      }
    } catch {
      /* best effort: the account exists either way and the name can be added in Edit profile */
    }
    try {
      await accountProfile.save(r.session.userId, { phone: e164Phone, ...(name ? { name } : {}) });
    } catch {
      /* the profile card just shows less */
    }
    await useIdentityStore.getState().hydrate(); // owner changed: reload owner-scoped stores
    return { ok: true };
  },

  async signInWithEmail(email: string, password: string, remember = true): Promise<AuthResult> {
    return finishEmailSession(await emailApi().signIn(email, password), remember, null);
  },

  /** Creates an email account. With "Confirm email" on in Supabase this returns `confirm-email` and the person logs in after opening the link. */
  async signUpWithEmail(email: string, password: string, name: string): Promise<AuthResult> {
    const result = await finishEmailSession(await emailApi().signUp(email, password, name.trim()), true, name.trim() || null);
    if (result.ok) track('signup', { method: 'email' });
    return result;
  },

  /** Google account chooser, then a Supabase session from Google's ID token (core/auth/google-api.ts). Creates the account on first use. */
  async signInWithGoogle(): Promise<AuthResult> {
    const google = createGoogleApi(getGoogleSdk(), getSupabase()?.auth as unknown as IdTokenAuthClientLike | undefined, getGoogleConfig());
    const r = await google.signIn();
    if (!r.ok) return { ok: false, reason: r.reason };
    const change = await accountSession.signIn(r.session, true);
    if (!change.ok) return { ok: false, reason: change.reason };
    await syncName(r.session.userId, r.name);
    await useIdentityStore.getState().hydrate(); // owner changed: reload owner-scoped stores
    return { ok: true };
  },

  /** True on an iPhone that can show the Apple sheet (iOS 13+, native module present). Android and Expo Go: false. */
  async isAppleAvailable(): Promise<boolean> {
    return createAppleApi(getAppleSdk(), getSupabase()?.auth as unknown as AppleIdTokenAuthClientLike | undefined).isAvailable();
  },

  /** Apple's sheet, then a Supabase session from Apple's identity token (core/auth/apple-api.ts). Creates the account on first use. */
  async signInWithApple(): Promise<AuthResult> {
    const apple = createAppleApi(getAppleSdk(), getSupabase()?.auth as unknown as AppleIdTokenAuthClientLike | undefined);
    const r = await apple.signIn();
    if (!r.ok) return { ok: false, reason: r.reason };
    const change = await accountSession.signIn(r.session, true);
    if (!change.ok) return { ok: false, reason: change.reason };
    await syncName(r.session.userId, r.name); // Apple sends the name only the first time
    await useIdentityStore.getState().hydrate(); // owner changed: reload owner-scoped stores
    return { ok: true };
  },

  /** Emails a 6-digit recovery code. */
  async requestPasswordReset(email: string): Promise<AuthResult> {
    const r = await emailApi().requestReset(email);
    return r.ok ? { ok: true } : { ok: false, reason: r.reason };
  },

  /** Checks the emailed code, sets the new password and signs the person in. */
  async resetPassword(email: string, code: string, newPassword: string): Promise<AuthResult> {
    return finishEmailSession(await emailApi().confirmReset(email, code, newPassword), true, null);
  },
} as const;
