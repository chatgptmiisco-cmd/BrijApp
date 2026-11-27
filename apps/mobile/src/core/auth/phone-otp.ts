/**
 * Phone OTP rules that do not depend on any SMS provider (AUTH-03, AUTH-08). Pure and fully tested.
 *
 * The provider (and its real rate limits) is an owner decision and is not chosen yet; these are the
 * CLIENT-SIDE guards that every provider needs anyway: validate the number before sending anything,
 * space out requests, cap requests per hour, and cap wrong codes per code. The server enforces its
 * own limits as well; these only keep honest users from hitting them and never replace them.
 */

/** E.164 Indian mobile number, or null when the input is not a valid Indian mobile number. */
export function normalizeIndianMobile(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, '');
  const match = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(digits);
  return match ? `+91${match[1]}` : null;
}

/** A one-time code is exactly six digits (spaces are tolerated, e.g. pasted "123 456"). */
export function normalizeOtpCode(input: string): string | null {
  const digits = input.replace(/\s/g, '');
  return /^\d{6}$/.test(digits) ? digits : null;
}

export const OTP_REQUEST_COOLDOWN_MS = 30_000;
export const OTP_MAX_REQUESTS_PER_HOUR = 5;
export const OTP_MAX_WRONG_CODES = 5;
const HOUR_MS = 60 * 60 * 1000;

export type RequestDecision =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly reason: 'COOLDOWN' | 'HOURLY_LIMIT';
      readonly retryAfterMs: number;
    };

/** Whether another OTP may be requested now, given the times of earlier requests (ms epoch). */
export function decideOtpRequest(requestTimes: readonly number[], now: number): RequestDecision {
  const recent = requestTimes.filter((t) => now - t < HOUR_MS).sort((a, b) => a - b);
  const last = recent.at(-1);
  if (last !== undefined && now - last < OTP_REQUEST_COOLDOWN_MS) {
    return { allowed: false, reason: 'COOLDOWN', retryAfterMs: OTP_REQUEST_COOLDOWN_MS - (now - last) };
  }
  if (recent.length >= OTP_MAX_REQUESTS_PER_HOUR) {
    const oldest = recent[0] as number;
    return { allowed: false, reason: 'HOURLY_LIMIT', retryAfterMs: HOUR_MS - (now - oldest) };
  }
  return { allowed: true };
}

export type VerifyDecision =
  | { readonly allowed: true; readonly attemptsLeft: number }
  | { readonly allowed: false; readonly reason: 'TOO_MANY_WRONG_CODES' };

/** After too many wrong codes the person must request a NEW code; the old one is dead. */
export function decideOtpVerify(wrongAttemptsForThisCode: number): VerifyDecision {
  return wrongAttemptsForThisCode >= OTP_MAX_WRONG_CODES
    ? { allowed: false, reason: 'TOO_MANY_WRONG_CODES' }
    : { allowed: true, attemptsLeft: OTP_MAX_WRONG_CODES - wrongAttemptsForThisCode };
}

/** Masks all but the last two digits for display and logs ("+91 ••••••••21"). Never log the full number. */
export function maskPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `+${digits.slice(0, 2)} ${'•'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-2)}`;
}
