import * as Location from 'expo-location';
import { ownerLifecycle } from '@/core/identity/owner-lifecycle';
import { createLogger } from '@/core/telemetry/logger';
import { i18n } from '@/i18n';
import {
  LeaseRegistry,
  type AcquireResult,
  type LeaseRequest,
  type LocationPolicy,
  type StatusListener,
} from './lease-registry';

/**
 * Native binding of the shared LocationCoordinator. The rules (one lease per purpose, derived
 * policy, stop-all, stale-callback protection) live in the unit-tested `LeaseRegistry`; this file
 * only translates the policy into the ONE `expo-location` background task.
 *
 * !! UNVERIFIED ON DEVICE: starting/stopping the task, the foreground-service notification and
 * background delivery behave differently across OS versions and OEM battery policies and must be
 * validated on real phones (roadmap Phase 05/16). Nothing here claims to survive force-stop.
 */

export const LOCATION_TASK = 'mera-braj-location-task';

const log = createLogger('location');
/** How long `stopAll()` waits for the native task to confirm it stopped before giving up on it. */
const STOP_TIMEOUT_MS = 4000;

export const leaseRegistry = new LeaseRegistry();

/** What the running native task was last started with, to avoid pointless restarts. */
let appliedKey: string | null = null;

const keyOf = (p: LocationPolicy) => `${p.background}|${p.accuracy}|${p.purposes.join(',')}`;
async function startNative(policy: LocationPolicy): Promise<void> {
  const accuracy = policy.accuracy === 'high' ? Location.Accuracy.High : Location.Accuracy.Balanced;
  // The always-on "presence" purpose alone needs far less than a recorded journey: a position every
  // minute or 50 m is enough for daily distance and the current town, and spares the battery.
  const presenceOnly = policy.purposes.length === 1 && policy.purposes[0] === 'presence';
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy,
    // Hypotheses from spec §7.5; tune on field walks.
    timeInterval: presenceOnly ? 60000 : 5000,
    distanceInterval: presenceOnly ? 50 : 5,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    activityType: presenceOnly ? Location.ActivityType.Other : Location.ActivityType.Fitness,
    foregroundService: {
      // Neutral wording on purpose: this notification can appear on the lock screen (spec §10.2).
      notificationTitle: i18n.t('common.appName'),
      notificationBody: i18n.t(presenceOnly ? 'presence.notificationBody' : 'yatra.notificationBody'),
      killServiceOnDestroy: false,
    },
  });
  appliedKey = keyOf(policy);
}

async function stopNative(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
  appliedKey = null;
}

/** Make the single native task match the derived policy (null → stop it). */
async function applyPolicy(policy: LocationPolicy | null): Promise<void> {
  if (!policy) {
    await stopNative();
    return;
  }
  if (
    appliedKey === keyOf(policy) &&
    (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))
  ) {
    return;
  }
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await stopNative();
  await startNative(policy);
}

export const locationCoordinator = {
  async acquire(request: LeaseRequest): Promise<AcquireResult> {
    const result = leaseRegistry.acquire(request);
    if (!result.granted) return result;
    try {
      await applyPolicy(result.policy);
    } catch (error) {
      // Could not start: undo the lease so no consumer believes location is running.
      leaseRegistry.release(result.lease.id);
      log.error('could not start the native location task', error);
      throw error;
    }
    return result;
  },

  async release(leaseId: string): Promise<void> {
    const policy = leaseRegistry.release(leaseId);
    try {
      await applyPolicy(policy);
    } catch (error) {
      log.error('could not update the native location task after release', error);
    }
  },

  /**
   * After a relaunch the native task may still be running. Re-register the in-memory lease WITHOUT
   * restarting the task, so the registry reflects reality and a later stop works.
   */
  adopt(request: LeaseRequest): AcquireResult {
    const result = leaseRegistry.acquire(request);
    if (result.granted) appliedKey = keyOf(result.policy);
    return result;
  },

  /**
   * Global "stop location features", logout, account switch, fatal error. Sign-out awaits this (it is
   * an owner-change teardown), so it must always settle: the native stop/start bridge calls
   * (`hasStartedLocationUpdatesAsync`, `stopLocationUpdatesAsync`) have no timeout of their own and
   * have been seen to hang on some Android OEM battery states, especially right after a Parikrama
   * recording (the high-accuracy foreground-service task) was running. A hang here used to hang
   * sign-out itself, with no error and no way out but to force-quit the app. Race it against a timeout
   * instead: the in-memory lease is always cleared either way, so the app stops using location even if
   * the native task cannot be confirmed stopped in time; a later app start's `stopOrphanedTask` check
   * catches it if the native stop never actually landed.
   */
  async stopAll(): Promise<void> {
    leaseRegistry.stopAll();
    try {
      await Promise.race([
        stopNative(),
        new Promise<void>((resolve) => setTimeout(resolve, STOP_TIMEOUT_MS)),
      ]);
    } catch (error) {
      log.error('could not stop the native location task', error);
    }
  },

  /**
   * App start: if the native task is running but NO lease in this process justifies it (for example it
   * survived a reboot or a crash), stop it. Location must never run without an active purpose.
   */
  async stopOrphanedTask(): Promise<boolean> {
    if (leaseRegistry.policy() !== null) return false;
    try {
      if (!(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))) return false;
      await stopNative();
      return true;
    } catch (error) {
      log.error('could not stop an orphaned location task', error);
      return false;
    }
  },

  /** Observe which purposes currently hold location (no coordinates). Returns an unsubscribe function. */
  subscribe: (listener: StatusListener) => leaseRegistry.subscribe(listener),
  status: () => leaseRegistry.status(),

  isTaskRunning(): Promise<boolean> {
    return Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
  },
};

// A different owner (sign-out, account switch, deletion) must never inherit a running location task.
ownerLifecycle.register('location', () => locationCoordinator.stopAll());
