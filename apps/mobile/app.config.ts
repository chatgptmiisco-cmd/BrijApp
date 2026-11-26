import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Environment-aware Expo configuration.
 *
 * `EXPO_PUBLIC_APP_ENV` (local | staging | production) is set per build profile in eas.json and in
 * the developer's shell/.env for local work. Each environment gets its own application identifier
 * so local, staging and production builds can coexist on one device and never share a backend.
 *
 * OWNER DECISION PENDING: the identifier base `com.merabraj.app` is a working placeholder. Confirm
 * the final bundle/package ID (and that the domain/brand is cleared) before any store submission;
 * it cannot be changed after release. See docs/KNOWN_LIMITATIONS.md.
 *
 * Native permission strings, background location/audio modes, notifications and deep-link hosts
 * are added by the phases that introduce those capabilities (Phase 05 onward), not enabled early.
 */

type AppEnv = 'local' | 'staging' | 'production';

function resolveAppEnv(value: string | undefined): AppEnv {
  if (value === 'staging' || value === 'production') return value;
  return 'local';
}

const APP_ENV = resolveAppEnv(process.env.EXPO_PUBLIC_APP_ENV);

/**
 * EAS project ID, created by the owner with `eas init` (the Expo project page shows it). It is a
 * public identifier, not a secret, and ends up in the app bundle. Leave empty until the project
 * exists; an `EAS_PROJECT_ID` environment variable overrides it (useful for CI).
 */
const EAS_PROJECT_ID: string = process.env.EAS_PROJECT_ID?.trim() || '';

const ID_BASE = 'com.merabraj.app';
const idSuffix: Record<AppEnv, string> = { local: '.dev', staging: '.staging', production: '' };
const nameSuffix: Record<AppEnv, string> = {
  local: ' (Dev)',
  staging: ' (Staging)',
  production: '',
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Mera Braj${nameSuffix[APP_ENV]}`,
  slug: 'mera-braj',
  scheme: APP_ENV === 'production' ? 'merabraj' : `merabraj-${APP_ENV}`,
  version: '0.1.0',
  orientation: 'portrait',
  // Placeholder Expo artwork until the Phase 02 brand assets exist; see docs/KNOWN_LIMITATIONS.md.
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: `${ID_BASE}${idSuffix[APP_ENV]}`,
    supportsTablet: false,
  },
  android: {
    package: `${ID_BASE}${idSuffix[APP_ENV]}`,
    adaptiveIcon: {
      backgroundColor: '#FBF7EE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Request only what the product needs (spec §7.2): Expo's template adds legacy external-storage
    // access and, in the main manifest, the draw-over-apps overlay. Neither is used. The overlay is
    // only blocked for production so development builds keep their debug tooling.
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      ...(APP_ENV === 'production' ? ['android.permission.SYSTEM_ALERT_WINDOW'] : []),
    ],
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#FBF7EE',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
    'expo-localization',
    [
      'expo-location',
      {
        // iOS permission text is English-only for now (localised InfoPlist strings are Phase 15).
        locationAlwaysAndWhenInUsePermission:
          'Mera Braj uses your location only while you record a journey, to measure distance. If you allow it, recording can continue while your phone is locked.',
        locationWhenInUsePermission:
          'Mera Braj uses your location while you record a journey, to measure distance.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    'expo-sqlite',
    'expo-secure-store',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  // Over-the-air updates (EAS Update). They stay OFF until EAS_PROJECT_ID (above) is filled in, so a
  // build can never point at a project that does not exist. Channels (development / preview /
  // production) are set per build profile in eas.json; an update published to a channel reaches only
  // builds made with that channel AND the same runtime version.
  //
  // runtimeVersion policy 'appVersion': an update reaches only builds with the same `version`. RULE:
  // whenever a native dependency, plugin or permission changes, bump `version` above and make a new
  // build; publishing JS-only updates to old native builds can crash the app.
  runtimeVersion: { policy: 'appVersion' },
  updates: EAS_PROJECT_ID
    ? {
        url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
        // Check on launch but never block startup waiting for the network (offline pilgrims): a
        // downloaded update is applied on the next launch.
        checkAutomatically: 'ON_LOAD',
        fallbackToCacheTimeout: 0,
      }
    : { enabled: false },
  extra: {
    appEnv: APP_ENV,
    ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
  },
});
