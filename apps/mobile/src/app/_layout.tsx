import { DarkTheme as NavDarkTheme, DefaultTheme as NavDefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ConfigErrorScreen } from '@/components/ConfigErrorScreen';
import { AnalyticsBridge } from '@/core/analytics/AnalyticsBridge';
import { HeartbeatBridge } from '@/core/heartbeat/HeartbeatBridge';
import { AppIconBridge } from '@/features/app-icon/AppIconBridge';
import { PushBridge } from '@/core/push/PushBridge';
import { GuideHost } from '@/features/guide/GuideHost';
import { ToastProvider } from '@/components/Toast';
import { envResult } from '@/core/config/env';
import { UpdateBanner } from '@/core/updates/UpdateBanner';
import '@/web/init';
import { WebShell } from '@/web/shell/WebShell'; // web only: loads stored files at start (a no-op on Android and iOS)
import '@/core/location/location-task'; // registers the background task at module scope
import { presenceService } from '@/core/presence/presence-service';
import { createLogger } from '@/core/telemetry/logger';
import { bhajanEngine, localEngine } from '@/features/bhajan/bhajan-runtime';
import { yatraRecorder } from '@/features/yatra/yatra-recorder';
import '@/i18n';
import { useConsentStore } from '@/stores/consent-store';
import { useIdentityStore } from '@/stores/identity-store';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useServerFlagsStore } from '@/stores/server-flags-store';
import { startCloudSyncLoop } from '@/core/sync/cloud-sync';
import { accountSession } from '@/core/auth/account-session';
import { useYatraStore } from '@/stores/yatra-store';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useAppFonts } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

const log = createLogger('app');

// Keep the native splash up until fonts and stored preferences are ready (no flash of wrong theme).
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  if (!envResult.ok) {
    return (
      <SafeAreaProvider>
        <ConfigErrorScreen issues={envResult.issues} />
      </SafeAreaProvider>
    );
  }
  return <AppRoot />;
}

function AppRoot() {
  const fonts = useAppFonts();
  const preferencesHydrated = usePreferencesStore((s) => s.hydrated);
  const identityHydrated = useIdentityStore((s) => s.hydrated);
  const ownerId = useIdentityStore((s) => s.ownerId);

  useEffect(() => {
    // Order matters: preferences open the database (and run migrations); identity needs it next.
    void (async () => {
      await usePreferencesStore.getState().hydrate();
      await accountSession.reconcileAtStart();
      await useIdentityStore.getState().hydrate();
      // Server kill switches; a failure keeps cached or local values (never fails open).
      void useServerFlagsStore.getState().refresh();
    })();
  }, []);

  // Save to the signed-in person's account: once an account owner is active, and keep going.
  const ownerKind = useIdentityStore((s) => s.kind);
  useEffect(() => {
    if (ownerKind !== 'account' || !ownerId) return undefined;
    // Mera Bhajan: pick unfinished song requests back up after a restart (a no-op when there are none).
    void bhajanEngine.resume(ownerId);
    return startCloudSyncLoop();
  }, [ownerKind, ownerId]);

  // Mera Bhajan on the phone needs no account: a song interrupted by an app restart starts again from the untouched recording.
  useEffect(() => {
    if (ownerId) void localEngine.resume(ownerId);
  }, [ownerId]);

  // Consent belongs to the active owner; reload whenever the owner changes.
  useEffect(() => {
    if (ownerId) {
      void useConsentStore.getState().load(ownerId);
      void useSankalpStore.getState().load(ownerId);
      // Never trust a persisted RECORDING: ask the OS, label any gap, then show the true state.
      void yatraRecorder
        .recover()
        .catch((error: unknown) => log.error('journey recovery failed', error))
        .finally(() => {
          void useYatraStore.getState().refresh();
          // After the journey check (which stops an orphaned task), bring always-on location back if
          // the person switched it on.
          void presenceService.ensure();
        });
    }
  }, [ownerId]);

  // Coming back to the app: if always-on location is on but something stopped it, restart it.
  useEffect(() => {
    if (ownerKind !== 'account') return undefined;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void presenceService.ensure();
    });
    return () => sub.remove();
  }, [ownerKind, ownerId]);

  useEffect(() => {
    if (fonts.error) log.error('font loading failed; using system fonts', fonts.error);
  }, [fonts.error]);

  const ready = (fonts.loaded || fonts.error !== null) && preferencesHydrated && identityHydrated;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ToastProvider>
            <ThemedStatusBar />
            <WebShell>
              <RootStack />
            </WebShell>
            <PushBridge />
            <HeartbeatBridge />
            <AppIconBridge />
            <AnalyticsBridge />
            <UpdateBanner />
            <GuideHost />
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

/**
 * Onboarding and the app proper are mutually exclusive route groups. `Stack.Protected` makes a deep
 * link into a guarded group redirect instead of rendering it: opening a link never bypasses
 * onboarding, and it never grants access to anything (authorisation is server-side, Phase 04).
 */
function RootStack() {
  const onboardingCompleted = usePreferencesStore((s) => s.onboardingCompleted);
  const { colors, isDark } = useTheme();

  // React Navigation's own theme (not our ThemeProvider) backs the scene container the top-tab
  // pager paints behind each tab while it mounts. Left at its white/black default, a cold-start
  // swipe into a not-yet-mounted tab flashes that default for a frame before the tab's own
  // background renders. Matching it to our real background removes the flash.
  const navigationTheme = useMemo(() => {
    const base = isDark ? NavDarkTheme : NavDefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.background,
        card: colors.card,
        border: colors.border,
        text: colors.text,
        primary: colors.primary,
      },
    };
  }, [isDark, colors]);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          // Screen transitions: a gentle slide-in. The OS "remove animations" setting still applies.
          animation: 'slide_from_right',
          animationDuration: 260,
        }}
      >
        <Stack.Protected guard={!onboardingCompleted}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={onboardingCompleted}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="shravan" />
          <Stack.Screen name="passport" />
          <Stack.Screen name="sankalp" />
          <Stack.Screen name="journey" />
          <Stack.Screen name="seva" />
          <Stack.Screen name="bhajan" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="nearby" />
          <Stack.Screen name="brij-towns" />
          <Stack.Screen name="town" />
          <Stack.Screen name="temple" />
        </Stack.Protected>
      </Stack>
    </NavigationThemeProvider>
  );
}
