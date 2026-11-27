/**
 * Locale contract shared by the mobile app and (later) backend content.
 *
 * Four first-class languages: Hindi (`hi`), English (`en`), Hinglish (`hinglish`, i.e. Hindi in
 * Roman script, BCP-47 `hi-Latn`) and Gujarati (`gu`). The internal id `hinglish` is stable (stored
 * on devices and in the backend); `bcp47Tag` gives the standards tag. Interface language and audio
 * language are independent preferences.
 */

export const LOCALES = ['hi', 'en', 'hinglish', 'gu'] as const;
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
  const first = languageCodes.find((c) => typeof c === 'string' && c.length > 0)?.toLowerCase();
  if (first?.startsWith('hi')) return 'hi';
  if (first?.startsWith('gu')) return 'gu';
  return 'en';
}

/** Audio narration language: a specific locale, or `app` = follow the interface language. */
export type AudioLanguagePreference = Locale | 'app';
export const AUDIO_LANGUAGE_CHOICES: readonly AudioLanguagePreference[] = ['app', ...LOCALES];

export function isAudioLanguage(value: unknown): value is AudioLanguagePreference {
  return typeof value === 'string' && (AUDIO_LANGUAGE_CHOICES as readonly string[]).includes(value);
}

/** The language audio should actually use, resolving `app` to the interface language. */
export function resolveAudioLanguage(pref: AudioLanguagePreference, interfaceLocale: Locale): Locale {
  return pref === 'app' ? interfaceLocale : pref;
}

/** Hindi and Gujarati need taller line boxes than Latin text (matras, conjuncts, headlines). */
export function usesTallScript(locale: Locale): boolean {
  return locale === 'hi' || locale === 'gu';
}

/** Standards-based language tag (e.g. for content APIs and screen-reader language hints). */
export function bcp47Tag(locale: Locale): string {
  switch (locale) {
    case 'hi':
      return 'hi-IN';
    case 'gu':
      return 'gu-IN';
    case 'hinglish':
      return 'hi-Latn-IN';
    default:
      return 'en-IN';
  }
}

/**
 * BCP-47 tag used for Intl number/date formatting. Hinglish uses Indian English formatting because
 * `hi-Latn` has no reliable Intl data on every device.
 */
export function intlLocaleFor(locale: Locale): string {
  if (locale === 'hi') return 'hi-IN';
  if (locale === 'gu') return 'gu-IN';
  return 'en-IN';
}
