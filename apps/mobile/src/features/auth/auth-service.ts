/**
 * The single seam between the sign-in screens and an account backend.
 *
 * Not connected yet. Phone OTP needs an SMS provider that has not been chosen (see
 * docs/KNOWN_LIMITATIONS.md), and Google, password sign-in and reset need the Phase 03 account work:
 * secure session storage, owner switching through `ownerLifecycle`, guest-data merge with explicit
 * confirmation, and server-side rate limits. Until those exist every call reports `unavailable`
 * instead of pretending to succeed, and the screens say so plainly. Nothing is sent anywhere.
 */
export type AuthResult = { readonly ok: true } | { readonly ok: false; readonly reason: 'unavailable' | 'invalid' };

const UNAVAILABLE: AuthResult = { ok: false, reason: 'unavailable' };

export const authService = {
  /** Start phone sign-in: send a one-time code to an E.164 number. */
  sendOtp(_e164Phone: string): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
  verifyOtp(_e164Phone: string, _code: string): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
  signInWithEmail(_email: string, _password: string): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
  signUp(_input: { name: string; e164Phone: string; email: string; password: string }): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
  signInWithGoogle(): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
  requestPasswordReset(_email: string): Promise<AuthResult> {
    return Promise.resolve(UNAVAILABLE);
  },
} as const;
