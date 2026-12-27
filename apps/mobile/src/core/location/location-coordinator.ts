import { ownerLifecycle } from '@/core/identity/owner-lifecycle';
import { createLogger } from '@/core/telemetry/logger';
import { locationDriver } from './location-driver';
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

export { LOCATION_TASK } from './location-driver';

const log = createLogger('location');
/** How long `stopAll()` waits for the native task to confirm it stopped before giving up on it. */
const STOP_TIMEOUT_MS = 4000;

export const leaseRegistry = new LeaseRegistry();

/** What the running native task was last started with, to avoid pointless restarts. */
let appliedKey: string | null = null;

const keyOf = (p: LocationPolicy) => `${p.background}|${p.accuracy}|${p.purposes.join(',')}`;
async function startNative(policy: LocationPolicy): Promise<void> {
  await locationDriver.start(policy);
  appliedKey = keyOf(policy);
}

async function stopNative(): Promise<void> {
  if (await locationDriver.hasStarted()) {
    await locationDriver.stop();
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
    (await locationDriver.hasStarted())
  ) {
    return;
  }
  if (await locationDriver.hasStarted()) await stopNative();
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
      if (!(await locationDriver.hasStarted())) return false;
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
    return locationDriver.hasStarted();
  },
};

// A different owner (sign-out, account switch, deletion) must never inherit a running location task.
ownerLifecycle.register('location', () => locationCoordinator.stopAll());
