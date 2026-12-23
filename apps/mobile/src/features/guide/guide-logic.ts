import type { GuideState, GuideTour, TourProgress, TourStatus } from './guide-types.ts';

/**
 * Pure rules of the guidance system (no React, no storage), so they can be tested without a phone.
 * Every value read back from storage is validated: a damaged or hand-edited value falls back to "nothing remembered".
 */

export const GUIDE_STATE_KEY = 'guide.state';

/** A person is offered at most one guide per app session and one per day. Dismissing an offer twice stops it for good. */
export const MIN_HOURS_BETWEEN_PROMPTS = 24;
export const MAX_OFFER_DISMISSALS = 2;

export function emptyGuideState(): GuideState {
  return { v: 1, tours: {}, offersDismissed: {}, lastPromptAt: null, welcomeAt: null, pendingBasics: false };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parseProgress(v: unknown): TourProgress | null {
  if (!isRecord(v)) return null;
  const { status, step, version, at } = v;
  if (status !== 'inProgress' && status !== 'done' && status !== 'skipped') return null;
  if (typeof step !== 'number' || !Number.isInteger(step) || step < 0 || step > 100) return null;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return null;
  if (typeof at !== 'string') return null;
  return { status, step, version, at };
}

export function parseGuideState(raw: string | null | undefined): GuideState {
  if (!raw) return emptyGuideState();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return emptyGuideState();
  }
  if (!isRecord(data) || data.v !== 1) return emptyGuideState();
  const tours: Record<string, TourProgress> = {};
  if (isRecord(data.tours)) {
    for (const [id, value] of Object.entries(data.tours)) {
      const progress = parseProgress(value);
      if (progress) tours[id] = progress;
    }
  }
  const offersDismissed: Record<string, number> = {};
  if (isRecord(data.offersDismissed)) {
    for (const [id, n] of Object.entries(data.offersDismissed)) {
      if (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 1000) offersDismissed[id] = n;
    }
  }
  return {
    v: 1,
    tours,
    offersDismissed,
    lastPromptAt: typeof data.lastPromptAt === 'string' ? data.lastPromptAt : null,
    welcomeAt: typeof data.welcomeAt === 'string' ? data.welcomeAt : null,
    pendingBasics: data.pendingBasics === true,
  };
}

export function serialiseGuideState(state: GuideState): string {
  return JSON.stringify(state);
}

export function tourStatus(state: GuideState, tour: GuideTour): TourStatus {
  const p = state.tours[tour.id];
  if (!p) return 'new';
  if (p.version < tour.version && p.status !== 'inProgress') return 'updated';
  if (p.version < tour.version) return 'updated';
  return p.status;
}

/** The step to continue from (0 when the tour was never started or was finished). */
export function resumeIndex(state: GuideState, tour: GuideTour): number {
  const p = state.tours[tour.id];
  if (!p || p.status !== 'inProgress' || p.version !== tour.version) return 0;
  return Math.min(p.step, tour.steps.length);
}

export function withProgress(state: GuideState, tour: GuideTour, status: TourProgress['status'], step: number, now: Date): GuideState {
  return { ...state, tours: { ...state.tours, [tour.id]: { status, step, version: tour.version, at: now.toISOString() } } };
}

export function withPrompt(state: GuideState, now: Date): GuideState {
  return { ...state, lastPromptAt: now.toISOString() };
}

export function withOfferDismissed(state: GuideState, tourId: string, now: Date): GuideState {
  return { ...state, lastPromptAt: now.toISOString(), offersDismissed: { ...state.offersDismissed, [tourId]: (state.offersDismissed[tourId] ?? 0) + 1 } };
}

/** Forget every tour and dismissed offer. */
export function resetGuides(state: GuideState): GuideState {
  return { ...emptyGuideState(), welcomeAt: state.welcomeAt };
}

export interface OfferContext {
  readonly now: Date;
  /** A guide was already offered or shown in this app session. */
  readonly offeredThisSession: boolean;
  /** A tour is on screen right now. */
  readonly tourActive: boolean;
}

/** True when this tour's quiet "show me" banner may appear now.  */
export function shouldOffer(state: GuideState, tour: GuideTour, ctx: OfferContext): boolean {
  if (ctx.tourActive || ctx.offeredThisSession) return false;
  const status = tourStatus(state, tour);
  if (status === 'done' || status === 'skipped') return false;
  if ((state.offersDismissed[tour.id] ?? 0) >= MAX_OFFER_DISMISSALS) return false;
  if (state.lastPromptAt) {
    const last = Date.parse(state.lastPromptAt);
    if (Number.isFinite(last) && ctx.now.getTime() - last < MIN_HOURS_BETWEEN_PROMPTS * 3_600_000) return false;
  }
  return true;
}
