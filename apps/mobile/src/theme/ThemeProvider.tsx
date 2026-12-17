import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, useColorScheme } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import * as SystemUI from 'expo-system-ui';
import { localDayKey, resolveTheme, textScaleFactor, type Theme } from '@mera-braj/design-tokens';
import { type Locale } from '@mera-braj/i18n';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useMotion } from './motion';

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
  // Today's date, refreshed whenever the app comes back to the foreground, so a festival theme starts and ends on time.
  const [day, setDay] = useState(() => localDayKey(new Date()));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setDay(localDayKey(new Date()));
    });
    return () => sub.remove();
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const theme = resolveTheme(choice, scheme === 'dark' || scheme === 'light' ? scheme : null, day);
    return {
      theme,
      colors: theme.colors,
      isDark: theme.isDark,
      language,
      textScale: textScaleFactor[textScalePreference],
    };
  }, [choice, scheme, day, language, textScalePreference]);

  // Keep the native root view (overscroll, keyboard resize flashes) in the theme background.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(value.colors.background).catch(() => undefined);
  }, [value.colors.background]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <ThemeFade color={value.colors.background} />
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

/**
 * Smooth theme change. The new theme applies instantly; a veil in the PREVIOUS background colour
 * starts mostly opaque and fades out over ~260 ms, so the switch reads as a crossfade rather than a
 * jump. It never blocks touches, and does nothing when the OS reduces motion.
 */
function ThemeFade({ color }: { color: string }) {
  const { reduced, duration } = useMotion();
  const previous = useRef(color);
  const from = useSharedValue(color);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (previous.current === color) return;
    const old = previous.current;
    previous.current = color;
    if (reduced) return;
    from.set(old);
    opacity.set(0.92);
    opacity.set(withTiming(0, { duration: duration('slow') * 0.62 }));
  }, [color, reduced, duration, from, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value, backgroundColor: from.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]} />;
}
