import type { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { createLogger } from '@/core/telemetry/logger';
import { ingestPresence } from '@/core/presence/presence-service';
import { ingestLocations, toFixes } from '@/features/yatra/yatra-recorder';
import { leaseRegistry } from './location-coordinator';
import { LOCATION_TASK } from './location-driver';
import { publishFixes } from './fix-bus';

const log = createLogger('location-task');

/**
 * The background location callback. It MUST be registered at module scope and imported by the root
 * layout, so it exists in the background JS runtime the OS may spin up with no React tree. It holds
 * no state: the persisted journey row is the authoritative stop marker, so a callback arriving
 * after a stop (or in a cold runtime) simply does nothing and retains no coordinates.
 *
 * !! UNVERIFIED ON DEVICE (see location-coordinator.ts).
 */
/** One batch of positions through the app's pipeline (the phone's background task and the browser watcher both call this). */
export async function processLocationBatch(locations: LocationObject[]): Promise<void> {
  if (locations.length === 0) return;
  const generation = leaseRegistry.generation;
  try {
    // The durable Yatra write comes first; optional consumers (Shravan, Passport) only afterwards.
    await ingestLocations(locations);
    // The opt-in always-on purpose (daily distance, nearby town). Its own isolation: never throws.
    await ingestPresence(locations);
    const failures = await publishFixes(leaseRegistry, generation, toFixes(locations));
    if (failures.length > 0) log.warn('a location consumer failed', failures.map((f) => f.purpose));
  } catch (e) {
    // Never rethrow into the OS callback; the next batch will try again. Message is redacted.
    log.error('could not store a location batch', e);
  }
}

TaskManager.defineTask<{ locations?: LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    log.error('location task reported an error', error);
    return;
  }
  const locations = data?.locations;
  if (!locations || locations.length === 0) return;
  await processLocationBatch(locations);
});
