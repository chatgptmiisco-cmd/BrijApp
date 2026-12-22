import * as SecureStore from 'expo-secure-store';
import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { type UpdateOutcome } from './update-logic';

const log = createLogger('updates');
/** Device-level flag (not owner-scoped: the splash update check runs before any owner is known). */
const JUST_APPLIED_KEY = 'mb.updates.just-applied';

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

export type SplashUpdateStage = 'checking' | 'downloading';
export type SplashUpdateOutcome = UpdateOutcome | 'timeout';

/**
 * The splash-screen path (owner decision 2026-12-23): check for and download an update immediately
 * on launch, while the brand splash is on screen, instead of waiting for the quiet background check
 * (`useAppUpdate`/`UpdateBanner`, unchanged and still running for every later launch and app-resume).
 * Bounded by `timeoutMs` so a slow or stalled network can never hold the splash screen open
 * indefinitely: whichever settles first wins, and a timeout is reported like any other non-outcome
 * so the splash falls back to its normal behaviour (the background mechanism picks it up later,
 * since nothing was fetched and consumed here). `onStage` drives the splash's progress UI; it is
 * never called at all when updates are off, so the caller can tell "not applicable" from "in
 * progress" without a separate check.
 */
export async function checkAndFetchUpdateForSplash(
  onStage: (stage: SplashUpdateStage) => void,
  timeoutMs: number,
): Promise<SplashUpdateOutcome> {
  const u = optionalModules.updates();
  if (!u || !u.isEnabled) return 'off';
  const work = (async (): Promise<UpdateOutcome> => {
    try {
      onStage('checking');
      const check = await u.checkForUpdateAsync();
      if (!check.isAvailable) return 'none';
      onStage('downloading');
      const fetched = await u.fetchUpdateAsync();
      return fetched.isNew ? 'ready' : 'none';
    } catch (error) {
      log.warn('splash update check failed', error);
      return 'error';
    }
  })();
  const timeout = new Promise<'timeout'>((resolve) => {
    setTimeout(() => resolve('timeout'), timeoutMs);
  });
  // The loser (usually `work`, on a timeout) is left to settle on its own and is simply ignored:
  // expo-updates gives no way to cancel an in-flight check/fetch.
  return Promise.race([work, timeout]);
}

/** Set right before restarting onto a splash-fetched update, so the next launch can say so once. */
export async function markUpdateJustApplied(updateId: string | null): Promise<void> {
  try {
    await SecureStore.setItemAsync(JUST_APPLIED_KEY, JSON.stringify({ updateId, at: Date.now() }));
  } catch (error) {
    log.warn('could not record the just-applied update flag', error);
  }
}

/** Read-and-clear: true at most once per applied update, for the Home-screen "updated" notice. */
export async function consumeJustAppliedUpdate(): Promise<boolean> {
  try {
    const raw = await SecureStore.getItemAsync(JUST_APPLIED_KEY);
    if (!raw) return false;
    await SecureStore.deleteItemAsync(JUST_APPLIED_KEY);
    return true;
  } catch (error) {
    log.warn('could not read the just-applied update flag', error);
    return false;
  }
}
