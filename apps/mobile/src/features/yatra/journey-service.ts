import { randomUUID } from 'expo-crypto';
import { track } from '@/core/analytics/analytics-runtime';
import { haptic } from '@/core/haptics';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { requestSync } from '@/core/sync/cloud-sync';
import { useYatraStore } from '@/stores/yatra-store';
import {
  checkManualJourney,
  deleteJourney as deleteJourneyWith,
  saveManualJourney as saveManualJourneyWith,
  saveReviewedJourney as saveReviewedJourneyWith,
  type JourneyActionDeps,
  type ManualJourneyInput,
} from './journey-actions';
import { deletePhotoFiles } from './photo-service';
import type { Completion, SessionRow } from './yatra-persistence';
import { yatraRecorder } from './yatra-recorder';

export { checkManualJourney };

const base: JourneyActionDeps = {
  ownerId: async () => (await identityRepository.ensureActiveOwner()).id,
  db: async () => (await getDatabase()).db,
  nowIso: () => new Date().toISOString(),
  uuid: () => randomUUID(),
};

async function afterSave(): Promise<void> {
  haptic.success();
  await useYatraStore.getState().refresh();
  requestSync();
}

/** Used by the phone and web "review and save" screens. Throws when saving fails; the caller shows the error. */
export function saveReviewedJourney(
  open: SessionRow,
  input: { name: string; note: string; completion: Completion },
): Promise<void> {
  return saveReviewedJourneyWith(
    { ...base, finish: (o, c) => yatraRecorder.finish(o, c), onCompleted: () => track('yatra_complete'), afterSave },
    open,
    input,
  );
}

/** Used by the phone and web "add a past journey" screens. */
export function saveManualJourney(checked: { date: string; km: number }, input: Pick<ManualJourneyInput, 'name' | 'note' | 'completion' | 'defaultName'>): Promise<void> {
  return saveManualJourneyWith({ ...base, afterSave }, checked, input);
}

/** Used by the phone and web journey detail screens. */
export function deleteSavedJourney(session: Pick<SessionRow, 'id'>): Promise<void> {
  return deleteJourneyWith(
    { ...base, deletePhotoFiles, afterDelete: () => useYatraStore.getState().refresh() },
    session.id,
  );
}
