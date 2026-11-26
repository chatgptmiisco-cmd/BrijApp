import { randomUUID } from 'expo-crypto';
import * as Location from 'expo-location';
import type { LocationObject } from 'expo-location';
import type { Fix } from '@mera-braj/tracking-core';
import { identityRepository } from '@/core/identity/identity-repository';
import { locationCoordinator } from '@/core/location/location-coordinator';
import type { LeaseRequest } from '@/core/location/lease-registry';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { recoverOnLaunch } from './session-machine';
import {
  applyBatch,
  applyEvent,
  createGpsSession,
  discardSession,
  finishSession,
  getOpenSession,
  type Completion,
  type SessionRow,
} from './yatra-persistence';

const log = createLogger('yatra');

/** Version label of the explanation the user agreed to for Yatra location use. */
const YATRA_CONSENT_VERSION = 'draft-1';

function leaseRequest(sessionId: string, background: boolean): LeaseRequest {
  return {
    purpose: 'yatra',
    sessionId,
    background,
    accuracy: 'high',
    consentVersion: YATRA_CONSENT_VERSION,
  };
}

/** OS location objects → pipeline fixes. Coordinates stay on the device and never reach a log. */
export function toFixes(locations: readonly LocationObject[]): Fix[] {
  return locations.map((l) => ({
    id: `${l.timestamp}:${l.coords.latitude.toFixed(6)}:${l.coords.longitude.toFixed(6)}`,
    latitude: l.coords.latitude,
    longitude: l.coords.longitude,
    timestampMs: l.timestamp,
    accuracyM: l.coords.accuracy ?? null,
  }));
}

/**
 * Entry point for every batch from the native task (also used in the foreground). Resolves the
 * active owner and open journey from the DATABASE, so it works in a cold background runtime.
 * Returns whether the batch was applied; ignored batches are not retained.
 */
export async function ingestLocations(locations: readonly LocationObject[]): Promise<boolean> {
  const owner = await identityRepository.ensureActiveOwner();
  const { db } = await getDatabase();
  const session = await getOpenSession(db, owner.id);
  if (!session || session.state !== 'RECORDING') return false;
  const result = await applyBatch(
    db,
    owner.id,
    session.id,
    toFixes(locations),
    new Date().toISOString(),
  );
  return result.applied;
}

async function context() {
  const owner = await identityRepository.ensureActiveOwner();
  const { db } = await getDatabase();
  return { ownerId: owner.id, db };
}

export type StartResult =
  { ok: true; sessionId: string } | { ok: false; reason: 'ALREADY_ACTIVE' | 'LOCATION_FAILED' };

export const yatraRecorder = {
  /** Create the durable journey, start location, then mark it RECORDING. */
  async start(input: {
    name: string;
    routeRef: string | null;
    background: boolean;
  }): Promise<StartResult> {
    const { ownerId, db } = await context();
    const id = randomUUID();
    try {
      await createGpsSession(db, {
        id,
        ownerId,
        name: input.name,
        routeRef: input.routeRef,
        timezone: deviceTimeZone(),
        now: new Date().toISOString(),
      });
    } catch (error) {
      if ((error as Error).name === 'ActiveSessionExistsError')
        return { ok: false, reason: 'ALREADY_ACTIVE' };
      throw error;
    }

    try {
      const lease = await locationCoordinator.acquire(leaseRequest(id, input.background));
      if (!lease.granted) throw new Error(lease.reason);
      await applyEvent(db, ownerId, id, 'READY', new Date().toISOString());
      return { ok: true, sessionId: id };
    } catch (error) {
      log.error('journey start failed; cleaning up', error);
      await locationCoordinator.stopAll();
      await discardSession(db, ownerId, id);
      return { ok: false, reason: 'LOCATION_FAILED' };
    }
  },

  /** Pausing stops location collection entirely (battery, privacy) and breaks the segment. */
  async pause(session: SessionRow): Promise<void> {
    const { ownerId, db } = await context();
    await applyEvent(db, ownerId, session.id, 'PAUSE', new Date().toISOString());
    await locationCoordinator.stopAll();
  },

  async resume(session: SessionRow, background: boolean): Promise<boolean> {
    const { ownerId, db } = await context();
    try {
      const lease = await locationCoordinator.acquire(leaseRequest(session.id, background));
      if (!lease.granted) return false;
      await applyEvent(db, ownerId, session.id, 'RESUME', new Date().toISOString());
      return true;
    } catch (error) {
      log.error('could not resume location', error);
      await locationCoordinator.stopAll();
      return false;
    }
  },

  /**
   * The user tapped Finish: stop collecting immediately and persist FINISHING, so nothing more is
   * recorded while the review screen is open. If the app dies here, recovery finalises it.
   */
  async beginFinish(session: SessionRow): Promise<void> {
    const { ownerId, db } = await context();
    await locationCoordinator.stopAll();
    if (session.state !== 'FINISHING') {
      await applyEvent(db, ownerId, session.id, 'FINISH', new Date().toISOString());
    }
  },

  /** Stop collecting FIRST, then finalise, so no fix can arrive after the journey is saved. */
  async finish(session: SessionRow, completion: Completion): Promise<void> {
    const { ownerId, db } = await context();
    await locationCoordinator.stopAll();
    await finishSession(db, ownerId, session.id, completion, new Date().toISOString());
  },

  async discard(session: SessionRow): Promise<boolean> {
    const { ownerId, db } = await context();
    await locationCoordinator.stopAll();
    return discardSession(db, ownerId, session.id);
  },

  /** Permission or system location lost mid-journey: label the gap, stop, keep what was recorded. */
  async markInterrupted(session: SessionRow): Promise<void> {
    if (session.state !== 'RECORDING') return;
    const { ownerId, db } = await context();
    await applyEvent(db, ownerId, session.id, 'INTERRUPT', new Date().toISOString());
    await locationCoordinator.stopAll();
  },

  /**
   * Run once at app start. Never trusts persisted RECORDING on its own: it asks the OS whether the
   * native task is still running (spec §7.3) and labels a gap honestly if it is not.
   */
  async recover(): Promise<SessionRow | null> {
    const { ownerId, db } = await context();
    const session = await getOpenSession(db, ownerId);
    if (!session) {
      // No open journey: any still-running native task is an orphan and must not keep using GPS.
      await locationCoordinator.stopOrphanedTask();
      return null;
    }

    let taskRunning = false;
    try {
      taskRunning = await locationCoordinator.isTaskRunning();
    } catch (error) {
      log.warn('could not query the native location task', error);
    }

    const action = recoverOnLaunch({
      state: session.state,
      acceptedCount: session.acceptedCount,
      osTaskRunning: taskRunning,
    });

    switch (action.kind) {
      case 'discard-empty':
        await discardSession(db, ownerId, session.id);
        return null;
      case 'mark-interrupted':
        if (session.state === 'RECORDING') {
          await applyEvent(db, ownerId, session.id, 'INTERRUPT', new Date().toISOString());
        }
        await locationCoordinator.stopAll();
        return getOpenSession(db, ownerId);
      case 'resume-finalize':
        await finishSession(
          db,
          ownerId,
          session.id,
          session.completion ?? 'partial',
          new Date().toISOString(),
        );
        return null;
      case 'keep':
        if (action.state === 'RECORDING' && taskRunning) {
          locationCoordinator.adopt(leaseRequest(session.id, true)); // registry reflects reality
        }
        return session;
    }
  },
};

/** Foreground-only helper for the UI: current permission snapshot from the OS. */
export async function readPermissionSnapshot() {
  const [servicesEnabled, fg, bg] = await Promise.all([
    Location.hasServicesEnabledAsync(),
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
  ]);
  return {
    servicesEnabled,
    foreground: fg.granted
      ? ('granted' as const)
      : fg.status === 'denied'
        ? ('denied' as const)
        : ('undetermined' as const),
    foregroundCanAskAgain: fg.canAskAgain,
    background: bg.granted
      ? ('granted' as const)
      : bg.status === 'denied'
        ? ('denied' as const)
        : ('undetermined' as const),
    approximateOnly:
      fg.granted && fg.android?.accuracy === 'coarse' ? true : fg.ios?.accuracy === 'reduced',
  };
}
