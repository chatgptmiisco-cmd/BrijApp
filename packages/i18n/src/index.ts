/**
 * Locale contract shared by the mobile app and (later) backend content.
 *
 * Phase 01 defines only the identifiers. Translation resources, the i18next setup and content
 * fallback rules arrive in Phase 02. Interface language and audio language are independent.
 */

export const LOCALES = ['hi', 'en', 'hinglish'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'hi';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * First-run default shown highlighted in the language picker (the user still chooses explicitly).
 * Hindi device languages map to Hindi; everything else starts as English.
 */
export function localeFromDevice(languageCodes: readonly (string | null | undefined)[]): Locale {
  const first = languageCodes.find((c) => typeof c === 'string' && c.length > 0);
  return first?.toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

/** BCP-47 tag used for Intl number/date formatting. Hinglish is Roman-script Hindi for India. */
export function intlLocaleFor(locale: Locale): string {
  return locale === 'hi' ? 'hi-IN' : 'en-IN';
}
