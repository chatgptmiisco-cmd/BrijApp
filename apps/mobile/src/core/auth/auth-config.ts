/**
 * Address of the account server that sends and checks the one-time codes (Kundali AI's WhatsApp OTP
 * service, reused as is by owner decision).
 *
 * Read from `EXPO_PUBLIC_AUTH_API_BASE_URL` (a public address, never a secret). Empty or invalid
 * means no account server is configured, and every sign-in action reports "not available".
 * Only https addresses are accepted, so a code is never sent over plain http.
 */
export function parseAuthApiBaseUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return null;
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

export const authApiBaseUrl: string | null = parseAuthApiBaseUrl(process.env.EXPO_PUBLIC_AUTH_API_BASE_URL);
