import { create } from 'zustand';
import { preferencesRepository } from '@/core/preferences/preferences-repository';
import { createLogger } from '@/core/telemetry/logger';
import {
  GUIDE_STATE_KEY,
  emptyGuideState,
  parseGuideState,
  resetGuides,
  resumeIndex,
  serialiseGuideState,
  withOfferDismissed,
  withProgress,
  withPrompt,
} from './guide-logic';
import type { GuideState, GuideTour } from './guide-types';
import { getTour } from './registry';

const log = createLogger('guide');

/** The tour on screen. `index` 0 is the "what is it, why it helps" card; steps are 1 to steps.length. */
export interface ActiveTour {
  readonly tourId: string;
  readonly index: number;
}

interface GuideStore {
  readonly hydrated: boolean;
  readonly state: GuideState;
  readonly active: ActiveTour | null;
  /** The one tour offered (or started) in this app session; nothing else is offered after it (runtime only). */
  readonly offeredTourId: string | null;
  hydrate(): Promise<void>;
  /** Start (or continue from where the person stopped) a tour. */
  start(tourId: string, options?: { restart?: boolean }): void;
  goTo(index: number): void;
  next(): void;
  prev(): void;
  /** The person pressed Skip: the guide closes and is not offered by itself again. */
  skip(): void;
  /** Closed without a decision (Android back, leaving): stays resumable. */
  pause(): void;
  markOfferShown(tourId: string): void;
  dismissOffer(tourId: string): void;
  /** End of the welcome screens. */
  completeWelcome(wantsTour: boolean): void;
  clearPendingBasics(): void;
  resetAll(): void;
}

export const useGuideStore = create<GuideStore>()((set, get) => {
  const commit = (state: GuideState, extra?: Partial<Pick<GuideStore, 'active' | 'offeredTourId'>>) => {
    set({ state, ...extra });
    void preferencesRepository.save(GUIDE_STATE_KEY, serialiseGuideState(state)).catch((error: unknown) => {
      log.error('could not save guide progress', error);
    });
  };
  const activeTour = (): GuideTour | undefined => {
    const a = get().active;
    return a ? getTour(a.tourId) : undefined;
  };

  return {
    hydrated: false,
    state: emptyGuideState(),
    active: null,
    offeredTourId: null,

    async hydrate() {
      try {
        const rows = await preferencesRepository.loadAll();
        const raw = rows.find((r) => r.key === GUIDE_STATE_KEY)?.value;
        set({ state: parseGuideState(raw), hydrated: true });
      } catch (error) {
        log.error('could not read guide progress; continuing without it', error);
        set({ state: emptyGuideState(), hydrated: true });
      }
    },

    start(tourId, options) {
      const tour = getTour(tourId);
      if (!tour) return;
      const index = options?.restart ? 0 : resumeIndex(get().state, tour);
      commit(withPrompt(withProgress(get().state, tour, 'inProgress', index, new Date()), new Date()), { active: { tourId, index }, offeredTourId: tourId });
    },

    goTo(index) {
      const tour = activeTour();
      const a = get().active;
      if (!tour || !a) return;
      if (index > tour.steps.length) {
        commit(withProgress(get().state, tour, 'done', tour.steps.length, new Date()), { active: null });
        return;
      }
      const i = Math.max(0, index);
      commit(withProgress(get().state, tour, 'inProgress', i, new Date()), { active: { tourId: a.tourId, index: i } });
    },
    next() {
      const a = get().active;
      if (a) get().goTo(a.index + 1);
    },
    prev() {
      const a = get().active;
      if (a) get().goTo(a.index - 1);
    },
    skip() {
      const tour = activeTour();
      const a = get().active;
      if (!tour || !a) return;
      commit(withProgress(get().state, tour, 'skipped', a.index, new Date()), { active: null });
    },
    pause() {
      const tour = activeTour();
      const a = get().active;
      if (!tour || !a) return;
      commit(withProgress(get().state, tour, 'inProgress', a.index, new Date()), { active: null });
    },

    markOfferShown(tourId) {
      if (get().offeredTourId === null) set({ offeredTourId: tourId });
    },
    dismissOffer(tourId) {
      commit(withOfferDismissed(get().state, tourId, new Date()));
    },
    completeWelcome(wantsTour) {
      commit({ ...get().state, welcomeAt: new Date().toISOString(), pendingBasics: wantsTour });
    },
    clearPendingBasics() {
      if (get().state.pendingBasics) commit({ ...get().state, pendingBasics: false });
    },
    resetAll() {
      commit(resetGuides(get().state), { active: null });
    },
  };
});
