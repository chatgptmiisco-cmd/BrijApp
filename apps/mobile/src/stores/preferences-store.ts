import { create } from 'zustand';
import { getLocales } from 'expo-localization';
import { localeFromDevice, type AudioLanguagePreference, type Locale } from '@mera-braj/i18n';
import { type TextScale, type ThemeChoice } from '@mera-braj/design-tokens';
import { setAppLanguage } from '@/i18n';
import {
  defaultPreferences,
  parsePreferences,
  PREFERENCE_KEYS,
  serialisePreference,
  type PreferenceKey,
  type Preferences,
} from '@/core/preferences/preferences';
import { preferencesRepository } from '@/core/preferences/preferences-repository';
import { createLogger } from '@/core/telemetry/logger';

const log = createLogger('preferences');

interface PreferencesState extends Preferences {
  /** False until stored preferences have been read; the root layout holds the splash until true. */
  readonly hydrated: boolean;
  /** False if the local database could not be opened: the app still runs with in-memory defaults. */
  readonly persistent: boolean;
  hydrate(): Promise<void>;
  setThemeChoice(value: ThemeChoice): void;
  setLanguage(value: Locale): void;
  setAudioLanguage(value: AudioLanguagePreference): void;
  setHapticsEnabled(value: boolean): void;
  setTextScale(value: TextScale): void;
  completeOnboarding(): void;
}

function deviceLocale(): Locale {
  try {
    return localeFromDevice(getLocales().map((l) => l.languageCode));
  } catch {
    return 'en';
  }
}

export const usePreferencesStore = create<PreferencesState>()((set, get) => {
  /** Apply in memory immediately (responsive UI), then persist durably. */
  const update = <K extends PreferenceKey>(key: K, value: Preferences[K]) => {
    set({ [key]: value } as Pick<Preferences, K>);
    if (!get().persistent) return;
    void preferencesRepository
      .save(key, serialisePreference(key, value))
      .catch((error: unknown) => {
        log.error('failed to persist preference', { key, error });
      });
  };

  return {
    ...defaultPreferences(deviceLocale()),
    hydrated: false,
    persistent: true,

    async hydrate() {
      const device = deviceLocale();
      try {
        const rows = await preferencesRepository.loadAll();
        const stored = parsePreferences(rows, device);
        set({ ...stored, hydrated: true, persistent: true });
        setAppLanguage(stored.language);
      } catch (error) {
        log.error('could not read preferences; continuing with defaults', error);
        set({ ...defaultPreferences(device), hydrated: true, persistent: false });
        setAppLanguage(device);
      }
    },

    setThemeChoice: (value) => update('themeChoice', value),
    setLanguage: (value) => {
      setAppLanguage(value);
      update('language', value);
    },
    setAudioLanguage: (value) => update('audioLanguage', value),
    setHapticsEnabled: (value) => update('hapticsEnabled', value),
    setTextScale: (value) => update('textScale', value),
    completeOnboarding: () => update('onboardingCompleted', true),
  };
});

export { PREFERENCE_KEYS };
