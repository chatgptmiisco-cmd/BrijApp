import { useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useConsentStore } from '@/stores/consent-store';
import { FLUSH_EVERY_MS, screenFromSegments } from './analytics-logic';
import { analytics } from './analytics-runtime';

/** Mounted once: app_open, one screen_view per screen, a flush every 30 s and when the app goes to the background. Renders nothing. */
export function AnalyticsBridge() {
  const segments = useSegments();
  const screen = screenFromSegments(segments);
  const lastScreen = useRef<string | null>(null);
  const granted = useConsentStore((s) => s.state.analytics);
  const wasGranted = useRef(granted);

  useEffect(() => {
    analytics.track('app_open');
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') analytics.track('app_open');
      else void analytics.flush();
    });
    const timer = setInterval(() => void analytics.flush(), FLUSH_EVERY_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (lastScreen.current === screen) return;
    lastScreen.current = screen;
    analytics.track('screen_view', { screen });
  }, [screen]);

  useEffect(() => {
    if (wasGranted.current && !granted) void analytics.withdraw();
    wasGranted.current = granted;
  }, [granted]);

  return null;
}
