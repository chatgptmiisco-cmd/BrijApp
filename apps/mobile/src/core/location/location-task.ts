import type { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { createLogger } from '@/core/telemetry/logger';
import { ingestLocations } from '@/features/yatra/yatra-recorder';
import { LOCATION_TASK } from './location-coordinator';

const log = createLogger('location-task');

/**
 * The background location callback. It MUST be registered at module scope and imported by the root
 * layout, so it exists in the background JS runtime the OS may spin up with no React tree. It holds
 * no state: the persisted journey row is the authoritative stop marker, so a callback arriving
 * after a stop (or in a cold runtime) simply does nothing and retains no coordinates.
 *
 * !! UNVERIFIED ON DEVICE (see location-coordinator.ts).
 */
TaskManager.defineTask<{ locations?: LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    log.error('location task reported an error', error);
    return;
  }
  const locations = data?.locations;
  if (!locations || locations.length === 0) return;
  try {
    await ingestLocations(locations);
  } catch (e) {
    // Never rethrow into the OS callback; the next batch will try again. Message is redacted.
    log.error('could not store a location batch', e);
  }
});
