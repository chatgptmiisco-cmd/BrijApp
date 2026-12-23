/**
 * Sign in with Apple (iOS): the phone shows Apple's own sheet (native AuthenticationServices), Apple hands back an
 * identity token, and that token is exchanged for a Supabase Auth session (`signInWithIdToken`). Accounts, sessions and
 * row-level security therefore stay in Brij's own Supabase project, exactly as for phone, email and Google sign-in.
 *
 * Replay protection: a random nonce is made for every attempt. Apple receives its SHA-256 hash and embeds it in the
 * identity token; Supabase receives the raw nonce and checks the two match.
 *
 * Network and the native SDK only: no storage and no UI. Every failure maps to a small fixed set of reasons (server
 * wording is never shown) and the token is never logged. Apple returns the person's name only the FIRST time an
 * account signs in; it is passed back so the caller can save it then.
 */
import type { OtpSession } from './otp-api';

/** The few native calls used, so tests can supply a fake. */
export interface AppleSdkLike {
  /** True only on iOS 13+ devices that can show the Apple sheet. */
  isAvailable(): Promise<boolean>;
  /** A fresh random string (the raw nonce). */
  randomNonce(): Promise<string>;
  /** Lower-case hex SHA-256 of `value`. */
  sha256(value: string): Promise<string>;
  /** Shows Apple's sheet. `hashedNonce` is sent to Apple. */
  signIn(hashedNonce: string): Promise<
    | { type: 'success'; identityToken: string | null; fullName: string | null }
    | { type: 'cancelled' }
  >;
}

interface SupabaseErrorLike {
  readonly message?: string;
  readonly status?: number;
  readonly name?: string;
}

/** The one Supabase auth call used. */
export interface AppleIdTokenAuthClientLike {
  signInWithIdToken(args: { provider: 'apple'; token: string; nonce: string }): Promise<{
    data: { session: { access_token: string; refresh_token: string; user: { id: string } | null } | null };
    error: SupabaseErrorLike | null;
  }>;
}

export type AppleSignInOutcome =
  | { readonly ok: true; readonly session: OtpSession; readonly name: string | null }
  | { readonly ok: false; readonly reason: 'cancelled' | 'network' | 'rate-limited' | 'unavailable' };

function errorCode(e: unknown): string {
  return typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
}
function errorMessage(e: unknown): string {
  return typeof e === 'object' && e !== null && 'message' in e ? String((e as { message: unknown }).message) : '';
}

/** Apple's "the person closed the sheet" code (and the "cancelled" variants some OS versions report). */
const CANCELLED_CODES = new Set(['ERR_REQUEST_CANCELED', 'ERR_CANCELED', '1001']);

function isNetworkMessage(message: string): boolean {
  return /network|fetch|timeout|timed out|offline|unreachable/i.test(message);
}

export function createAppleApi(sdk: AppleSdkLike | undefined, auth: AppleIdTokenAuthClientLike | undefined) {
  return {
    /** True when this device can show the Apple sheet and a Supabase client exists. Never throws. */
    async isAvailable(): Promise<boolean> {
      if (!sdk || !auth) return false;
      try {
        return await sdk.isAvailable();
      } catch {
        return false;
      }
    },

    async signIn(): Promise<AppleSignInOutcome> {
      if (!sdk || !auth) return { ok: false, reason: 'unavailable' };

      let identityToken: string;
      let rawNonce: string;
      let name: string | null;
      try {
        rawNonce = await sdk.randomNonce();
        const result = await sdk.signIn(await sdk.sha256(rawNonce));
        if (result.type === 'cancelled') return { ok: false, reason: 'cancelled' };
        if (!result.identityToken) return { ok: false, reason: 'unavailable' };
        identityToken = result.identityToken;
        name = result.fullName?.trim() || null;
      } catch (e) {
        if (CANCELLED_CODES.has(errorCode(e))) return { ok: false, reason: 'cancelled' };
        if (isNetworkMessage(errorMessage(e))) return { ok: false, reason: 'network' };
        return { ok: false, reason: 'unavailable' };
      }

      try {
        const { data, error } = await auth.signInWithIdToken({ provider: 'apple', token: identityToken, nonce: rawNonce });
        if (error) {
          if (error.name === 'AuthRetryableFetchError' || error.status === 0 || (error.status === undefined && isNetworkMessage(error.message ?? ''))) {
            return { ok: false, reason: 'network' };
          }
          if (error.status === 429) return { ok: false, reason: 'rate-limited' };
          return { ok: false, reason: 'unavailable' };
        }
        const s = data.session;
        if (s && s.access_token && s.refresh_token && s.user?.id) {
          return { ok: true, session: { accessToken: s.access_token, refreshToken: s.refresh_token, userId: s.user.id }, name };
        }
        return { ok: false, reason: 'unavailable' };
      } catch {
        return { ok: false, reason: 'network' };
      }
    },
  } as const;
}
