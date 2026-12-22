import {
  isThemeChoice,
  TEXT_SCALES,
  type TextScale,
  type ThemeChoice,
} from '@mera-braj/design-tokens';
import { isAudioLanguage, isLocale, type AudioLanguagePreference, type Locale } from '@mera-braj/i18n';

/**
 * Device-level preferences (theme, language, onboarding, accessibility). Pure parsing/serialising
 * logic, separated from storage so every stored value is validated on read: a corrupt or
 * hand-edited row falls back to a safe default instead of crashing the app or being trusted.
 */

export interface Preferences {
  readonly themeChoice: ThemeChoice;
  readonly language: Locale;
  /** Spoken-story language. `app` follows the interface language; chosen separately from it. */
  readonly audioLanguage: AudioLanguagePreference;
  readonly onboardingCompleted: boolean;
  readonly hapticsEnabled: boolean;
  readonly textScale: TextScale;
}

export type PreferenceKey = keyof Preferences;

export const PREFERENCE_KEYS: readonly PreferenceKey[] = [
  'themeChoice',
  'language',
  'audioLanguage',
  'onboardingCompleted',
  'hapticsEnabled',
  'textScale',
];

export function defaultPreferences(deviceLocale: Locale): Preferences {
  return {
    themeChoice: 'vrindavan',
    language: deviceLocale,
    // Stories are narrated in Hindi unless the listener picks another language (or 'app' to follow the interface language).
    audioLanguage: 'hi',
    onboardingCompleted: false,
    hapticsEnabled: true,
    textScale: 'default',
  };
}

export interface PreferenceRow {
  readonly key: string;
  readonly value: string;
}

export function parsePreferences(
  rows: readonly PreferenceRow[],
  deviceLocale: Locale,
): Preferences {
  const defaults = defaultPreferences(deviceLocale);
  const raw = new Map(rows.map((r) => [r.key, r.value]));

  const themeRaw = raw.get('themeChoice');
  const langRaw = raw.get('language');
  const audioRaw = raw.get('audioLanguage');
  const scaleRaw = raw.get('textScale');

  return {
    themeChoice: isThemeChoice(themeRaw) ? themeRaw : defaults.themeChoice,
    language: isLocale(langRaw) ? langRaw : defaults.language,
    audioLanguage: isAudioLanguage(audioRaw) ? audioRaw : defaults.audioLanguage,
    onboardingCompleted: parseBool(raw.get('onboardingCompleted'), defaults.onboardingCompleted),
    hapticsEnabled: parseBool(raw.get('hapticsEnabled'), defaults.hapticsEnabled),
    textScale: (TEXT_SCALES as readonly string[]).includes(scaleRaw ?? '')
      ? (scaleRaw as TextScale)
      : defaults.textScale,
  };
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return fallback;
}

export function serialisePreference<K extends PreferenceKey>(
  _key: K,
  value: Preferences[K],
): string {
  return String(value);
}
