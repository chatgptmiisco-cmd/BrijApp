import * as Location from 'expo-location';
import type { LocationObject } from 'expo-location';
import { AppState, Platform } from 'react-native';
import { identityRepository } from '@/core/identity/identity-repository';
import { leaseRegistry, locationCoordinator } from '@/core/location/location-coordinator';
import { optionalModules } from '@/core/native/optional-modules';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { addDays, localDateOf } from '@/features/sankalp/dates';
import { reminderPermission } from '@/features/sankalp/reminders-service';
import { toFixes } from '@/features/yatra/yatra-recorder';
import { i18n } from '@/i18n';
import { townById, townName } from './braj-towns';
import {
  isPresenceEnabled,
  readPresence,
  recordPresence,
  setPresenceEnabled,
  type PresenceSummary,
} from './presence-store';

const log = createLogger('presence');
const CHANNEL = 'nearby-places';
/** Version label of the explanation the person agreed to for always-on location. */
const PRESENCE_CONSENT_VERSION = 'presence-1';

function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

/** The display name of a town in the current language (falls back to its plain name). */
export function regionLabel(region: string): string {
  const town = townById(region);
  return town ? townName(town, i18n.language) : region;
}

async function announce(region: string): Promise<void> {
  const N = optionalModules.notifications();
  if (!N) return;
  try {
    // Only if the person already allowed notifications; this never asks from the background.
    const status = await N.getPermissionsAsync();
    if (!status.granted) return;
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CHANNEL, {
        name: i18n.t('presence.channelName'),
        importance: N.AndroidImportance.DEFAULT,
        lockscreenVisibility: N.AndroidNotificationVisibility.PUBLIC,
      });
    }
    await N.scheduleNotificationAsync({
      content: {
        title: i18n.t('presence.noticeTitle', { town: regionLabel(region) }),
        body: i18n.t('presence.noticeBody'),
        data: { route: '/nearby' },
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
    });
  } catch (error) {
    log.warn('could not show the nearby-places notice', error);
  }
}

/**
 * Called by the background task for every batch (also in a cold runtime with no screens). Does
 * nothing unless the signed-in person switched always-on location on. Never throws into the OS.
 */
export async function ingestPresence(locations: readonly LocationObject[]): Promise<void> {
  try {
    const owner = await identityRepository.ensureActiveOwner();
    if (owner.kind !== 'account') return;
    const { db } = await getDatabase();
    if (!(await isPresenceEnabled(db, owner.id))) return;
    const tz = timeZone();
    const result = await recordPresence(
      db,
      owner.id,
      toFixes(locations),
      (ms) => localDateOf(ms, tz),
      new Date().toISOString(),
    );
    if (result.announce) await announce(result.announce);
  } catch (error) {
    log.error('could not store the always-on location', error);
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// When the app last came to the front. Android needs a moment after that before it lets a foreground service start
// ("cannot be started when the application is in the background" otherwise), and `AppState` says "active" earlier.
let lastActiveAt = Date.now();
AppState.addEventListener('change', (state) => {
  if (state === 'active') lastActiveAt = Date.now();
});
const SETTLE_MS = 1500;

/** Resolves true once the app is in the foreground and has been for a moment, false after the timeout. */
async function waitForForeground(timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (AppState.currentState === 'active') {
      const settle = SETTLE_MS - (Date.now() - lastActiveAt);
      if (settle > 0) await sleep(settle);
      if (AppState.currentState === 'active') return true;
    } else {
      await sleep(500);
    }
  }
  return false;
}

let starting: Promise<boolean> | null = null;

/**
 * Start the always-on task, one start at a time (switching on and the "app came back" check can both ask), only while
 * the app is in front, retrying a few times with growing pauses because Android may still refuse in the first seconds.
 */
function startWithRetry(): Promise<boolean> {
  if (starting) return starting;
  starting = (async () => {
    const pauses = [0, 1500, 3000, 6000, 12000];
    for (let attempt = 0; attempt < pauses.length; attempt += 1) {
      if (pauses[attempt]) await sleep(pauses[attempt] ?? 0);
      if (!(await waitForForeground(60_000))) return false;
      try {
        return await acquire();
      } catch (error) {
        log.warn('start of always-on location failed, will retry', { attempt: attempt + 1, error });
      }
    }
    return false;
  })().finally(() => {
    starting = null;
  });
  return starting;
}

export type EnableResult =
  | 'ok'
  | 'not-signed-in'
  | 'services-off'
  | 'foreground-denied'
  | 'background-denied'
  | 'failed';

async function backgroundGranted(): Promise<boolean> {
  return (await Location.getBackgroundPermissionsAsync()).granted;
}

/** Take the always-on lease (and so start the background task) if everything it needs is in place. */
async function acquire(): Promise<boolean> {
  if (locationCoordinator.status().purposes.includes('presence')) return true;
  const result = await locationCoordinator.acquire({
    purpose: 'presence',
    sessionId: 'presence',
    background: true,
    accuracy: 'balanced',
    consentVersion: PRESENCE_CONSENT_VERSION,
  });
  return result.granted;
}

export const presenceService = {
  /**
   * Switch always-on location on. Must be called from a screen that has already shown the explanation
   * (the OS prompts follow it). Asks for foreground, then background ("Allow all the time").
   */
  async enable(): Promise<EnableResult> {
    const owner = await identityRepository.ensureActiveOwner();
    if (owner.kind !== 'account') return 'not-signed-in';
    try {
      if (!(await Location.hasServicesEnabledAsync())) return 'services-off';
      let fg = await Location.getForegroundPermissionsAsync();
      if (!fg.granted) fg = await Location.requestForegroundPermissionsAsync();
      if (!fg.granted) return 'foreground-denied';
      if (!(await backgroundGranted())) {
        const bg = await Location.requestBackgroundPermissionsAsync();
        if (!bg.granted) return 'background-denied';
      }
      // Best effort and only now: notices about the town need notification permission.
      void reminderPermission(true);
      const { db } = await getDatabase();
      await setPresenceEnabled(db, owner.id, true, new Date().toISOString());
      // Android refuses to start a foreground service while the app is in the background, and the
      // "Allow all the time" step sends the person to Settings: wait for the app to be back in front.
      const started = await startWithRetry();
      if (!started) {
        await setPresenceEnabled(db, owner.id, false, new Date().toISOString());
        return 'failed';
      }
      return 'ok';
    } catch (error) {
      log.error('could not switch on always-on location', error);
      return 'failed';
    }
  },

  async disable(): Promise<void> {
    const owner = await identityRepository.ensureActiveOwner();
    const { db } = await getDatabase();
    await setPresenceEnabled(db, owner.id, false, new Date().toISOString());
    const lease = leaseRegistry.activeLease('presence');
    if (lease) await locationCoordinator.release(lease.id);
  },

  /**
   * Make the running state match the switch: call at app start, when the app returns to the front,
   * and after anything that stops all location (a journey interruption). Does nothing when it is off,
   * when nobody is signed in, or when the OS permission has since been withdrawn (then it is switched
   * off, so the screen tells the truth).
   */
  async ensure(): Promise<void> {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      if (owner.kind !== 'account') return;
      const { db } = await getDatabase();
      if (!(await isPresenceEnabled(db, owner.id))) return;
      if (!(await backgroundGranted())) {
        await setPresenceEnabled(db, owner.id, false, new Date().toISOString());
        return;
      }
      await startWithRetry();
    } catch (error) {
      log.warn('could not restore always-on location', error);
    }
  },

  async summary(): Promise<PresenceSummary> {
    const owner = await identityRepository.ensureActiveOwner();
    const { db } = await getDatabase();
    const tz = timeZone();
    const now = Date.now();
    const today = localDateOf(now, tz);
    return readPresence(db, owner.id, today, addDays(today, -6), now);
  },
};

