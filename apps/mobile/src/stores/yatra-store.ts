import { create } from 'zustand';
import { identityRepository } from '@/core/identity/identity-repository';
import { ownerLifecycle } from '@/core/identity/owner-lifecycle';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import {
  getOpenSession,
  lifetimeStats,
  listSaved,
  type LifetimeStats,
  type SessionRow,
} from '@/features/yatra/yatra-persistence';

const log = createLogger('yatra-store');

const EMPTY_STATS: LifetimeStats = {
  savedCount: 0,
  completedCount: 0,
  gpsDistanceM: 0,
  manualDistanceM: 0,
};

interface YatraState {
  readonly loaded: boolean;
  /** The open (recording / paused / interrupted / finishing) journey, if any. */
  readonly open: SessionRow | null;
  readonly saved: readonly SessionRow[];
  readonly stats: LifetimeStats;
  /** Re-read everything from SQLite (the store never holds the only copy of anything). */
  refresh(): Promise<void>;
  /** Cheap re-read of just the open journey (polled while recording). */
  refreshOpen(): Promise<void>;
  reset(): void;
}

export const useYatraStore = create<YatraState>()((set) => ({
  loaded: false,
  open: null,
  saved: [],
  stats: EMPTY_STATS,

  async refresh() {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      const [open, saved, stats] = await Promise.all([
        getOpenSession(db, owner.id),
        listSaved(db, owner.id),
        lifetimeStats(db, owner.id),
      ]);
      set({ loaded: true, open, saved, stats });
    } catch (error) {
      log.error('could not load journeys', error);
      set({ loaded: true });
    }
  },

  async refreshOpen() {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      set({ open: await getOpenSession(db, owner.id) });
    } catch (error) {
      log.warn('could not refresh the open journey', error);
    }
  },

  reset() {
    set({ loaded: false, open: null, saved: [], stats: EMPTY_STATS });
  },
}));

ownerLifecycle.register('yatra-store', () => useYatraStore.getState().reset());
