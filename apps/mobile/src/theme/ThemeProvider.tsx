import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { resolveTheme, textScaleFactor, type Theme } from '@mera-braj/design-tokens';
import { type Locale } from '@mera-braj/i18n';
import { usePreferencesStore } from '@/stores/preferences-store';

interface ThemeContextValue {
  readonly theme: Theme;
  readonly colors: Theme['colors'];
  readonly isDark: boolean;
  readonly language: Locale;
  /** Multiplier from the optional large-text preference (on top of the OS font scale). */
  readonly textScale: number;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Resolves the active theme from the user's choice (a concrete theme or "match my phone") and
 * the OS appearance, and exposes semantic tokens. Switching is instant: no restart, no reload.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const choice = usePreferencesStore((s) => s.themeChoice);
  const language = usePreferencesStore((s) => s.language);
  const textScalePreference = usePreferencesStore((s) => s.textScale);
  const scheme = useColorScheme();

  const value = useMemo<ThemeContextValue>(() => {
    const theme = resolveTheme(choice, scheme === 'dark' || scheme === 'light' ? scheme : null);
    return {
      theme,
      colors: theme.colors,
      isDark: theme.isDark,
      language,
      textScale: textScaleFactor[textScalePreference],
    };
  }, [choice, scheme, language, textScalePreference]);

  // Keep the native root view (overscroll, keyboard resize flashes) in the theme background.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(value.colors.background).catch(() => undefined);
  }, [value.colors.background]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
