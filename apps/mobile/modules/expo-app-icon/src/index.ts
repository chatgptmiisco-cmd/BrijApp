import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * Switches the app's launcher icon between the alternate icons that the `plugins/app-icons` config plugin
 * bundled into the build. Reusable by anything (a settings screen today, remote configuration later): it knows
 * nothing about which icons exist, only their names.
 *
 *  - An icon is identified by its id (`catalog.json`); `null` always means the default icon.
 *  - The operating system is the source of truth: Android keeps which launcher alias is enabled, iOS keeps
 *    `alternateIconName`. Both persist across app restarts, updates and reboots, so nothing is mirrored in JS.
 *  - The module is optional: in Expo Go, or a build made before it was added, `isSupported()` is false.
 */
interface ExpoAppIconNative {
  isSupported(): boolean;
  getActiveIcon(): string | null;
  setActiveIcon(name: string | null): Promise<string | null>;
}

const native = requireOptionalNativeModule<ExpoAppIconNative>('ExpoAppIcon');

/** True when this build can switch icons (native module present and the OS allows it). */
export function isSupported(): boolean {
  try {
    return native?.isSupported() ?? false;
  } catch {
    return false;
  }
}

/** The icon currently set, or `null` for the default icon (also when unsupported). */
export function getActiveIcon(): string | null {
  try {
    return native?.getActiveIcon() ?? null;
  } catch {
    return null;
  }
}

/**
 * Sets the launcher icon (`null` restores the default). Resolves with the icon that is active afterwards.
 * Rejects when unsupported, when the name is not bundled in this build, or when the OS refuses.
 * On iOS the system shows its own "You have changed the icon" notice; on Android the launcher may take a
 * few seconds to redraw, and a few launchers restart the app.
 */
export async function setActiveIcon(name: string | null): Promise<string | null> {
  if (!native) throw new Error('ERR_APP_ICON_UNAVAILABLE: this build cannot change the app icon');
  return native.setActiveIcon(name);
}
