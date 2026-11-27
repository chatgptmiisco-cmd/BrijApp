import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { type Locale } from '@mera-braj/i18n';
import en from './resources/en';
import hi from './resources/hi';
import gu from './resources/gu';
import hinglish from './resources/hinglish';

/**
 * App-wide i18n instance. Resources are bundled (offline-first) and initialised synchronously.
 *
 * Fallback policy (owner's prompt §8): a missing key never shows a raw key to the user — Hindi and
 * Hinglish fall back to English. Reviewed spiritual CONTENT (stories, narration) follows its own
 * stricter rule elsewhere: a missing translation is labelled, never silently substituted.
 */
export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    hinglish: { translation: hinglish },
    gu: { translation: gu },
  },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

export function setAppLanguage(language: Locale): void {
  if (i18n.language !== language) void i18n.changeLanguage(language);
}

/** Display names for the language picker. Intentionally NOT translated: each in its own script. */
export const LANGUAGE_NATIVE_NAMES: Readonly<Record<Locale, string>> = {
  hi: 'हिन्दी',
  en: 'English',
  hinglish: 'Hinglish',
  gu: 'ગુજરાતી',
};

/**
 * One natural line per language, written in that language (not translated: the choice must be
 * readable before it is applied). Hindi is Devanagari; Hinglish is Hindi in English letters.
 */
export const LANGUAGE_DESCRIPTIONS: Readonly<Record<Locale, string>> = {
  hi: 'पूरा ऐप हिन्दी में',
  en: 'The whole app in English',
  hinglish: 'Hindi, English letters mein',
  gu: 'આખી એપ ગુજરાતીમાં',
};
