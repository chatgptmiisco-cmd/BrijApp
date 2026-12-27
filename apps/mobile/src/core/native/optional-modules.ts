/**
 * Guarded access to native modules that were added after the development build on a phone may have
 * been made (audio, notifications, image picker, camera, file system, sharing, image manipulator).
 *
 * A build that does not contain a module makes `require('expo-x')` THROW ("Cannot find native
 * module"). Importing such a module at the top of a file that loads at startup would therefore crash
 * the whole app on an old build. Everything that uses these modules goes through here instead: each
 * loader returns the module, or `null` when this build does not have it, and the feature then
 * hides itself or says it needs an app update. Nothing is cached when it fails, so a feature
 * recovers on its own after a new build is installed.
 */

import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

type Loader<T> = () => T | null;

function guarded<T>(factory: () => T): Loader<T> {
  let cached: T | null = null;
  return () => {
    if (cached) return cached;
    try {
      cached = factory();
      return cached;
    } catch {
      return null;
    }
  };
}

/**
 * Minimal shape of react-native-view-shot. Its package ships TypeScript source that does not compile
 * under this project's strict settings, so its own types are not imported.
 */
export interface ViewShotModule {
  captureRef: (
    target: unknown,
    options: { format: 'png' | 'jpg'; quality: number; result: 'tmpfile' },
  ) => Promise<string>;
}

/* eslint-disable @typescript-eslint/no-require-imports */
export const optionalModules = {
  notifications: guarded(() => {
    // expo-notifications cannot schedule reminders or receive Expo push in a browser (web push needs its own service worker and a
    // server-side sender, which is not part of this build). Reminders and push therefore report "not available" on web.
    if (Platform.OS === 'web') throw new Error('expo-notifications is not supported in the browser build');
    return require('expo-notifications') as typeof import('expo-notifications');
  }),
  imagePicker: guarded(() => require('expo-image-picker') as typeof import('expo-image-picker')),
  imageManipulator: guarded(
    () => require('expo-image-manipulator') as typeof import('expo-image-manipulator'),
  ),
  fileSystem: guarded(() => require('expo-file-system') as typeof import('expo-file-system')),
  sharing: guarded(() => require('expo-sharing') as typeof import('expo-sharing')),
  audio: guarded(() => require('expo-audio') as typeof import('expo-audio')),
  documentPicker: guarded(
    () => require('expo-document-picker') as typeof import('expo-document-picker'),
  ),
  camera: guarded(() => require('expo-camera') as typeof import('expo-camera')),
  updates: guarded(() => {
    // Probe first: a build without the updates native half cannot check for updates and just carries on.
    if (!requireOptionalNativeModule('ExpoUpdates')) throw new Error('expo-updates is not in this build');
    return require('expo-updates') as typeof import('expo-updates');
  }),
  clipboard: guarded(() => {
    // Probe first: a build made before expo-clipboard was added has no native half, and the Bhakti prayer page then falls back to Share.
    if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoClipboard')) throw new Error('expo-clipboard is not in this build');
    return require('expo-clipboard') as typeof import('expo-clipboard');
  }),
  speech: guarded(() => {
    // Probe first: requiring the JS of a module whose native half is missing logs a red error in dev builds.
    if (Platform.OS !== 'web' && !requireOptionalNativeModule('ExpoSpeech')) throw new Error('expo-speech is not in this build');
    return require('expo-speech') as typeof import('expo-speech');
  }),
  viewShot: guarded(() => require('react-native-view-shot') as ViewShotModule),
  /** The on-device music engine for Mera Bhajan "My own voice" (modules/expo-bhajan-engine). */
  bhajanEngine: guarded(() => {
    if (!requireOptionalNativeModule('ExpoBhajanEngine')) throw new Error('the bhajan engine is not in this build');
    return require('../../../modules/expo-bhajan-engine') as typeof import('../../../modules/expo-bhajan-engine');
  }),
  /** Launcher icon switching (modules/expo-app-icon). */
  appIcon: guarded(() => {
    if (!requireOptionalNativeModule('ExpoAppIcon')) throw new Error('app icon switching is not in this build');
    return require('../../../modules/expo-app-icon') as typeof import('../../../modules/expo-app-icon');
  }),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export type OptionalModuleName = keyof typeof optionalModules;

export function isAvailable(name: OptionalModuleName): boolean {
  return optionalModules[name]() !== null;
}
