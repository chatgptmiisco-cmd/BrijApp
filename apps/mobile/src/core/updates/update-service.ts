import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { type UpdateOutcome } from './update-logic';

const log = createLogger('updates');

export interface UpdateInfo {
  /** False in development builds and Expo Go, or in a build without the updates module. */
  enabled: boolean;
  channel: string | null;
  runtimeVersion: string | null;
  updateId: string | null;
  createdAt: Date | null;
  /** True while the app still runs the JavaScript it was built with (no downloaded update in use). */
  embedded: boolean;
}

/** What this build is running now. */
export function currentUpdate(): UpdateInfo {
  const u = optionalModules.updates();
  if (!u || !u.isEnabled) return { enabled: false, channel: null, runtimeVersion: null, updateId: null, createdAt: null, embedded: true };
  return { enabled: true, channel: u.channel, runtimeVersion: u.runtimeVersion, updateId: u.updateId, createdAt: u.createdAt, embedded: u.isEmbeddedLaunch };
}

/**
 * Asks the server whether a newer update exists for this build's channel and runtime version and, if so, downloads it. The new code
 * is NOT started here: the person restarts when ready (or it is used at the next launch). Never throws.
 */
export async function checkAndFetchUpdate(): Promise<UpdateOutcome> {
  const u = optionalModules.updates();
  if (!u || !u.isEnabled) return 'off';
  try {
    const check = await u.checkForUpdateAsync();
    if (!check.isAvailable) return 'none';
    const fetched = await u.fetchUpdateAsync();
    return fetched.isNew ? 'ready' : 'none';
  } catch (error) {
    log.warn('update check failed', error);
    return 'error';
  }
}

/** Restarts the app on the downloaded update. */
export async function restartToApplyUpdate(): Promise<void> {
  const u = optionalModules.updates();
  if (!u || !u.isEnabled) return;
  try {
    await u.reloadAsync();
  } catch (error) {
    log.warn('restart for update failed', error);
  }
}
