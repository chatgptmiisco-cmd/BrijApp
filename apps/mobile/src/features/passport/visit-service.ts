import { randomUUID } from 'expo-crypto';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { registerPlaceVisit, type VisitDeps } from './visit-actions';

const log = createLogger('place-visit');

const deps: VisitDeps = {
  ownerId: async () => (await identityRepository.ensureActiveOwner()).id,
  db: async () => (await getDatabase()).db,
  uuid: () => randomUUID(),
  nowIso: () => new Date().toISOString(),
  today: () => localDateOf(Date.now(), deviceTimeZone()),
};

/** Phone and web "I visited". Never throws: returns whether the visit was stored. */
export async function recordPlaceVisit(place: { name: string; id: string }): Promise<boolean> {
  try {
    return (await registerPlaceVisit(deps, place)).ok;
  } catch (error) {
    log.warn('could not save the visit', error);
    return false;
  }
}
