import { existsSync, readFileSync } from 'node:fs';
import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Environment-aware Expo configuration.
 *
 * `EXPO_PUBLIC_APP_ENV` (dev | staging | production) is set per build profile in eas.json and in
 * the developer's shell/.env for local work. It DEFAULTS to `dev` when unset (development builds and
 * Expo Go). `dev` = development build / Expo Go, `staging` = preview build, `production` = production
 * build. Each environment gets its own application identifier so they can coexist on one device and
 * never share a backend.
 *
 * OWNER DECISION PENDING: the identifier base `com.merabrij.app` is a working placeholder. Confirm
 * the final bundle/package ID (and that the domain/brand is cleared) before any store submission;
 * it cannot be changed after release. See docs/KNOWN_LIMITATIONS.md.
 *
 * Native permission strings, background location/audio modes, notifications and deep-link hosts
 * are added by the phases that introduce those capabilities (Phase 05 onward), not enabled early.
 */

type AppEnv = 'dev' | 'staging' | 'production';

function resolveAppEnv(value: string | undefined, buildProfile: string | undefined): AppEnv {
  if (value === 'dev' || value === 'staging' || value === 'production') return value;
  // A cloud build that did not set EXPO_PUBLIC_APP_ENV still knows which profile it is built with.
  if (buildProfile === 'production') return 'production';
  if (buildProfile === 'preview') return 'staging';
  return 'dev';
}

const APP_ENV = resolveAppEnv(process.env.EXPO_PUBLIC_APP_ENV, process.env.EAS_BUILD_PROFILE);

/**
 * EAS project ID and Expo account owner. Public identifiers (not secrets), written here on purpose and NOT
 * read from any environment variable or .env file: EAS CLI reads them from this file to find the project.
 * Find them with `npx eas-cli project:info`. The app `slug` must match the EAS project slug.
 */
const EAS_PROJECT_ID = 'f7052a97-0191-416b-8fec-f2f82578129d';
const EAS_OWNER = 'miiscolab';

/**
 * Google sign-in (docs/GOOGLE_SIGN_IN_SETUP.md). The Google client IDs come from the Firebase project and are public
 * identifiers. Firebase's Android file is optional: it is used when EAS supplies it (file variable GOOGLE_SERVICES_JSON)
 * or it sits next to this file (git-ignored); sign-in itself needs only the web client ID and the app's signing SHA-1
 * registered in Firebase. The iOS URL scheme is the iOS client ID reversed.
 */
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
const GOOGLE_IOS_URL_SCHEME = GOOGLE_IOS_CLIENT_ID
  ? `com.googleusercontent.apps.${GOOGLE_IOS_CLIENT_ID.replace(/\.apps\.googleusercontent\.com$/, '')}`
  : undefined;
const GOOGLE_SERVICES_JSON = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';

/**
 * Firebase's Android file, used for push notifications (Firebase Cloud Messaging) and optionally for Google sign-in. It is
 * used only when it exists AND contains this build's package name: a file without it would fail the Android build, so it is
 * skipped with a warning instead (push then reports "unavailable" in that build).
 */
function googleServicesFileFor(packageName: string): string | undefined {
  if (!existsSync(GOOGLE_SERVICES_JSON)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(GOOGLE_SERVICES_JSON, 'utf8')) as {
      client?: { client_info?: { android_client_info?: { package_name?: string } } }[];
    };
    if (parsed.client?.some((c) => c.client_info?.android_client_info?.package_name === packageName)) return GOOGLE_SERVICES_JSON;
    console.warn(`[app.config] ${GOOGLE_SERVICES_JSON} has no Android app for ${packageName}; push notifications will not work in this build.`);
  } catch {
    console.warn(`[app.config] ${GOOGLE_SERVICES_JSON} could not be read; push notifications will not work in this build.`);
  }
  return undefined;
}

/**
 * The Google plugin REFUSES to run for iOS without the iOS URL scheme (it throws), which would fail the whole iOS build.
 * So an iOS cloud build without EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID leaves Google sign-in out (the app then hides its Google
 * button on iPhone); Apple, email and phone sign-in are unaffected. Android builds never need the iOS value.
 */
function googleSignInPlugin(): ExpoConfig['plugins'] & unknown[] {
  if (GOOGLE_IOS_URL_SCHEME) return [['@react-native-google-signin/google-signin', { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }]];
  if (process.env.EAS_BUILD_PLATFORM === 'ios') {
    console.warn('[app.config] EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is not set: this iOS build has no Google sign-in.');
    return [];
  }
  return ['@react-native-google-signin/google-signin'];
}

const CAMERA_PURPOSE =
  'Mera Brij uses the camera only to scan an official check-in QR code at a place you visit.';

const ID_BASE = 'com.merabrij.app';
const idSuffix: Record<AppEnv, string> = { dev: '.dev', staging: '.staging', production: '' };
// Name shown under the icon. Only dev and preview builds carry a label, so they can sit beside the real app.
const displayName: Record<AppEnv, string> = {
  dev: 'Mera Brij Dev',
  staging: 'Mera Brij Preview',
  production: 'Mera Brij',
};

const GOOGLE_SERVICES_FILE = googleServicesFileFor(`${ID_BASE}${idSuffix[APP_ENV]}`);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: displayName[APP_ENV],
  slug: 'mera-brij',
  owner: EAS_OWNER,
  scheme: APP_ENV === 'production' ? 'merabraj' : `merabraj-${APP_ENV}`,
  // 1.1.0: adds the native Google Sign-In module, so OTA updates must not reach 1.0.0 builds (see runtimeVersion below).
  // 1.2.0: adds the native pager (react-native-pager-view) for swiping between the bottom tabs, so OTA updates must not reach 1.1.x builds.
  // 1.3.0: adds native Sign in with Apple (expo-apple-authentication) and the iOS Apple Sign In capability.
  // 1.4.0: adds the native alternate app icons (plugins/app-icons + modules/expo-app-icon: Android launcher aliases, iOS alternate icon sets).
  version: '1.0.0',
  orientation: 'portrait',
  // Main icon: the Divine Bansuri artwork (feather, flute and lotus), built by tools/generate-main-icon.py
  // (owner decision 2026-12-24; replaces the earlier feather-and-flute mark from tools/generate-icons.py).
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: `${ID_BASE}${idSuffix[APP_ENV]}`,
    supportsTablet: false,
    // Sign in with Apple capability (App Store rule 4.8: required because Google sign-in is offered).
    usesAppleSignIn: true,
    infoPlist: {
      // The app only uses the encryption built into iOS (HTTPS), so App Store Connect need not ask each upload.
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  // Web (approved 2026-12-27, ADR-002 amendment): one static single-page app from the same Expo codebase.
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/images/icon.png',
  },
  android: {
    package: `${ID_BASE}${idSuffix[APP_ENV]}`,
    ...(GOOGLE_SERVICES_FILE ? { googleServicesFile: GOOGLE_SERVICES_FILE } : {}),
    adaptiveIcon: {
      backgroundColor: '#310013',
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
    // Sign in with Apple (iOS only; ignored on Android).
    'expo-apple-authentication',
    // Google sign-in (native). Firebase project client IDs; see GOOGLE_* above.
    ...googleSignInPlugin(),
    [
      'expo-splash-screen',
      {
        backgroundColor: '#5C1523',
        image: './assets/images/splash-icon.png',
        imageWidth: 140,
      },
    ],
    'expo-localization',
    // Map rendering (MapLibre 11, New Architecture). Needs a native rebuild.
    '@maplibre/maplibre-react-native',
    [
      'expo-location',
      {
        // iOS permission text is English-only for now (localised InfoPlist strings are Phase 15).
        locationAlwaysAndWhenInUsePermission:
          'Mera Brij uses your location while you record a journey, and, only if you turn on "Nearby places and distance" in Profile, all the time, also when the app is closed, to add up the distance you cover and suggest places in the town you are in.',
        locationWhenInUsePermission:
          'Mera Brij uses your location while you record a journey, to measure distance.',
        // Legacy iOS key, same promise as above (otherwise iOS shows a generic placeholder).
        locationAlwaysPermission:
          'Mera Brij uses your location while you record a journey and, only if you turn on "Nearby places and distance" in Profile, also when the app is closed.',
        // Not used: no step counting or motion sensing, so no motion prompt/permission.
        motionUsagePermission: false,
        locationFullAccuracyPermission:
          'Mera Brij uses your precise location to measure the distance you walk and to check in at the right place.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    'expo-sqlite',
    // Stores the sign-in session. No biometric lock is used, so no Face ID permission is declared.
    ['expo-secure-store', { faceIDPermission: false }],
    // --- Native modules for the remaining modules (added 2026-11-27, owner-approved). Least privilege:
    // only Mera Bhajan asks for the microphone (while recording), and push (remote) notifications are NOT enabled yet.
    [
      // Brij Shravan: story playback only (no recording). Background playback keeps audio going with
      // the screen locked and lets lock-screen controls work.
      'expo-audio',
      {
        // Mera Bhajan records the person's own singing, only while they press Record.
        microphonePermission:
          'Mera Brij uses the microphone only while you record your own bhajan. Recordings stay on this phone unless you choose to make a song from them.',
        recordAudioAndroid: true,
        enableBackgroundPlayback: true,
        enableBackgroundRecording: false,
      },
    ],
    [
      // Journey photos chosen from the library. No camera or microphone access.
      'expo-image-picker',
      {
        photosPermission:
          'Mera Brij lets you add photos to your journeys. Photos stay on this phone unless you choose to back them up.',
        // Must match expo-camera below: if the picker plugin REMOVED the camera permission, QR scanning
        // could never ask for it. The picker is only ever used for the photo library, never the camera.
        cameraPermission: CAMERA_PURPOSE,
        // NOT false: `false` makes this plugin BLOCK android.permission.RECORD_AUDIO in the merged manifest
        // (tools:node="remove"), which overrides expo-audio and left Mera Bhajan with no microphone permission.
        // The picker never records video/audio; this only keeps the permission that Mera Bhajan needs.
        microphonePermission:
          'Mera Brij uses the microphone only while you record your own bhajan. Recordings stay on this phone unless you choose to make a song from them.',
      },
    ],
    [
      // Passport: scan an official check-in QR code. Camera only, never the microphone.
      'expo-camera',
      {
        cameraPermission: CAMERA_PURPOSE,
        microphonePermission: false,
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    // Sankalp reminders (local notifications). Remote push is not enabled until a provider is chosen.
    ['expo-notifications', { color: '#8D303D' }],
    // Share a full data export / journey card as a file.
    'expo-sharing',
    // Alternate app icons (Profile > Settings > Appearance > App icon): Android launcher aliases + iOS icon sets.
    './plugins/app-icons',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
    // Web only: set when the web app is served below a path of a larger site (the portfolio serves it at /app; see apps/portfolio/scripts/sync-app.mjs).
    ...(process.env.EXPO_WEB_BASE_URL ? { baseUrl: process.env.EXPO_WEB_BASE_URL } : {}),
  },
  // Over-the-air updates (EAS Update), pointed at the EAS project above. Channels (development / preview /
  // production) are set per build profile in eas.json; an update published to a channel reaches only
  // builds made with that channel AND the same runtime version.
  //
  // runtimeVersion policy 'appVersion': an update reaches only builds with the same `version`. RULE:
  // whenever a native dependency, plugin or permission changes, bump `version` above and make a new
  // build; publishing JS-only updates to old native builds can crash the app.
  runtimeVersion: { policy: 'appVersion' },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    // Check on launch but never block startup waiting for the network (offline pilgrims): a
    // downloaded update is applied on the next launch.
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
  },
  extra: {
    appEnv: APP_ENV,
    eas: { projectId: EAS_PROJECT_ID },
  },
});
