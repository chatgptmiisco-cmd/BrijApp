/**
 * Pure helpers for the sign-in and sign-up forms (validation, formatting, password strength).
 * No network and no storage: the screens call these before anything is sent anywhere.
 */

/** Digits only, without a leading +91 / 91 / 0 trunk prefix, capped at 10 digits. */
export function indianMobileDigits(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/** Indian mobile numbers are ten digits starting 6 to 9. */
export function isValidIndianMobile(input: string): boolean {
  return /^[6-9]\d{9}$/.test(indianMobileDigits(input));
}

/** E.164 form (+91XXXXXXXXXX), or null when the number is not valid. */
export function toE164India(input: string): string | null {
  const digits = indianMobileDigits(input);
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

/** 98765 43210, for display while typing. */
export function formatIndianMobile(input: string): string {
  const d = indianMobileDigits(input);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

export function isValidEmail(input: string): boolean {
  const value = input.trim();
  if (value.length === 0 || value.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export const MIN_PASSWORD_LENGTH = 8;

/** The standard rule for a new password: 8+ characters with an upper-case letter, a lower-case letter and a number. */
export function isStandardPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password);
}

/** 0 (empty) to 4: length, mixed case, a digit, a symbol. Guidance only, never a gate beyond the minimum. */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (password.length === 0) return 0;
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (password.length < MIN_PASSWORD_LENGTH) return Math.min(score, 1) as 0 | 1;
  return Math.max(1, score) as 1 | 2 | 3 | 4;
}

/** m:ss for the resend countdown. */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const OTP_LENGTH = 6;
export const RESEND_SECONDS = 30;
