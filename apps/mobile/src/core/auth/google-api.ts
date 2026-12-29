/**
 * Google sign-in: the phone shows Google's own account chooser (native SDK, configured from the Firebase project's
 * OAuth client IDs), Google hands back an ID token, and that token is exchanged for a Supabase Auth session
 * (`signInWithIdToken`). Accounts, sessions and row-level security therefore stay in Brij's own Supabase project,
 * exactly as for phone sign-in; Firebase only provides the Google client configuration.
 *
 * Network and the native SDK only: no storage and no UI. Every failure maps to a small fixed set of reasons (server
 * wording is never shown) and the token is never logged.
 */
import type { OtpSession } from './otp-api';

/** The few native Google SDK calls used, so tests can supply a fake. */
export interface GoogleSdkLike {
  configure(options: { webClientId: string; iosClientId?: string }): void;
  hasPlayServices(): Promise<boolean>;
  signIn(): Promise<
    | { type: 'success'; data: { idToken: string | null; user: { name: string | null; email: string } } }
    | { type: 'cancelled'; data: null }
  >;
  /** Forget the previous Google account choice, so the next sign-in shows the chooser again. */
  signOut(): Promise<unknown>;
}

interface SupabaseErrorLike {
  readonly message?: string;
  readonly status?: number;
  readonly name?: string;
}

/** The one Supabase auth call used. */
export interface IdTokenAuthClientLike {
  signInWithIdToken(args: { provider: 'google'; token: string }): Promise<{
    data: { session: { access_token: string; refresh_token: string; user: { id: string } | null } | null };
    error: SupabaseErrorLike | null;
  }>;
}

export interface GoogleConfig {
  readonly webClientId: string;
  readonly iosClientId?: string;
}

export type GoogleSignInOutcome =
  | { readonly ok: true; readonly session: OtpSession; readonly name: string | null }
  | { readonly ok: false; readonly reason: 'cancelled' | 'network' | 'rate-limited' | 'unavailable' };

function errorCode(e: unknown): string {
  return typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
}
/** Development builds only: says which step failed (code and message, never the token) so a setup mistake can be found. */
function diagnose(step: string, detail: unknown): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn(`[google-signin] ${step}`, detail);
}
function errorMessage(e: unknown): string {
  return typeof e === 'object' && e !== null && 'message' in e ? String((e as { message: unknown }).message) : '';
}

/** Codes of the native SDK: SIGN_IN_CANCELLED is "12501" on Android and "-5" on iOS; IN_PROGRESS is "ASYNC_OP_IN_PROGRESS". */
const CANCELLED_CODES = new Set(['-5', 'SIGN_IN_CANCELLED', '12501', 'ASYNC_OP_IN_PROGRESS', 'IN_PROGRESS']);

function isNetworkMessage(message: string): boolean {
  return /network|fetch|timeout|timed out|offline|unreachable/i.test(message);
}

export function createGoogleApi(
  sdk: GoogleSdkLike | undefined,
  auth: IdTokenAuthClientLike | undefined,
  config: GoogleConfig | undefined,
) {
  let configured = false;
  return {
    /** True when this build has what Google sign-in needs: the native SDK, a Supabase client and a Google web client ID. */
    isAvailable(): boolean {
      return !!sdk && !!auth && !!config?.webClientId;
    },

    async signIn(): Promise<GoogleSignInOutcome> {
      if (!sdk || !auth || !config?.webClientId) return { ok: false, reason: 'unavailable' };

      let idToken: string;
      let name: string | null;
      try {
        if (!configured) {
          sdk.configure({
            webClientId: config.webClientId,
            ...(config.iosClientId ? { iosClientId: config.iosClientId } : {}),
          });
          configured = true;
        }
        await sdk.hasPlayServices();
        // Always show the account chooser: a previous Google account must not be reused silently after a sign-out.
        await sdk.signOut().catch(() => undefined);
        const result = await sdk.signIn();
        if (result.type === 'cancelled') return { ok: false, reason: 'cancelled' };
        if (!result.data.idToken) {
          diagnose('Google returned no ID token', undefined);
          return { ok: false, reason: 'unavailable' };
        }
        idToken = result.data.idToken;
        name = result.data.user.name?.trim() || null;
      } catch (e) {
        diagnose('native sign-in failed', { code: errorCode(e), message: errorMessage(e) });
        if (CANCELLED_CODES.has(errorCode(e))) return { ok: false, reason: 'cancelled' };
        if (isNetworkMessage(errorMessage(e)) || errorCode(e) === '7') return { ok: false, reason: 'network' };
        return { ok: false, reason: 'unavailable' };
      }

      try {
        const { data, error } = await auth.signInWithIdToken({ provider: 'google', token: idToken });
        if (error) {
          diagnose('Supabase rejected the Google token', { status: error.status, name: error.name, message: error.message });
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
