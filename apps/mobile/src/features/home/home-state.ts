import type { SessionState } from '../yatra/session-machine.ts';

/**
 * What the Home screen shows, derived ONLY from real stored state. Pure and tested.
 *
 * Safety rules encoded here:
 *  - Home never starts a recording itself. "Start" navigates to the Yatra screen, which owns the
 *    permission steps and the single start path (`yatraRecorder.start`, one open journey per owner
 *    is also enforced by the database). Every other state navigates to an EXISTING screen.
 *  - Home reads the open journey from the shared store; it has no location listener of its own.
 */

export type HeroActionKind = 'start' | 'continue' | 'resume' | 'recover' | 'save';

export interface HeroAction {
  readonly kind: HeroActionKind;
  readonly route: '/yatra' | '/journey/review';
  /** i18n key of the button label. */
  readonly labelKey: string;
  /** Whether the hero shows the live distance and duration of the journey. */
  readonly showsProgress: boolean;
}

export function decideHeroAction(open: { readonly state: SessionState } | null): HeroAction {
  if (!open) {
    return { kind: 'start', route: '/yatra', labelKey: 'home.startParikrama', showsProgress: false };
  }
  switch (open.state) {
    case 'PAUSED':
      return { kind: 'resume', route: '/yatra', labelKey: 'ui.resumeParikrama', showsProgress: true };
    case 'INTERRUPTED':
      return { kind: 'recover', route: '/yatra', labelKey: 'ui.recoverParikrama', showsProgress: true };
    case 'FINISHING':
      return { kind: 'save', route: '/journey/review', labelKey: 'yatra.save', showsProgress: true };
    case 'PREPARING':
    case 'RECORDING':
      return { kind: 'continue', route: '/yatra', labelKey: 'ui.continueParikrama', showsProgress: true };
    default:
      // SAVED_LOCAL is never an "open" journey; treat anything unexpected as no active journey.
      return { kind: 'start', route: '/yatra', labelKey: 'home.startParikrama', showsProgress: false };
  }
}

export interface GoalLike {
  readonly id: string;
  readonly status: string;
  readonly isJap: boolean;
}

export type DashboardCard = 'jap' | 'sankalp' | 'latestJourney';

export interface DashboardPlan {
  /** Cards to render, in order. Only cards backed by real data ever appear. */
  readonly cards: readonly DashboardCard[];
  readonly japGoalId: string | undefined;
  readonly sankalpGoalId: string | undefined;
  /** True only after data has loaded and there is nothing at all to show or resume. */
  readonly showWelcome: boolean;
}

export function planDashboard(input: {
  goals: readonly GoalLike[];
  hasSavedJourney: boolean;
  hasOpenJourney: boolean;
  /** False until the stores have read local data (avoids flashing a welcome state while loading). */
  loaded: boolean;
}): DashboardPlan {
  const active = input.goals.filter((g) => g.status === 'active');
  const jap = active.find((g) => g.isJap);
  const sankalp = active.find((g) => !g.isJap);
  const cards: DashboardCard[] = [];
  if (jap) cards.push('jap');
  if (sankalp) cards.push('sankalp');
  if (input.hasSavedJourney) cards.push('latestJourney');
  return {
    cards,
    japGoalId: jap?.id,
    sankalpGoalId: sankalp?.id,
    showWelcome: input.loaded && cards.length === 0 && !input.hasOpenJourney,
  };
}

export type GreetingPeriod = 'morning' | 'afternoon' | 'evening';

/** Which greeting to show for a local hour (0-23): before noon, before 5 pm, otherwise evening. */
export function greetingPeriod(hour: number): GreetingPeriod {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}
