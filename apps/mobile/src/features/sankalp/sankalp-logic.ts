import { addDays, compareDates, monthRange, weekRange, type LocalDate } from './dates.ts';

/**
 * Sankalp rules (spec §25). Pure and storage-free. Progress is ALWAYS derived from the event
 * ledger — there is no mutable counter — so corrections, deletions and duplicate syncs can never
 * drift it. Nothing here shames, ranks or resets: a missed period is neutral and lifetime totals
 * are never reduced by it.
 */

export const GOAL_KINDS = ['binary', 'count', 'duration'] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

export const CADENCES = ['daily', 'weekly', 'monthly', 'once'] as const;
export type Cadence = (typeof CADENCES)[number];

export type GoalStatus = 'active' | 'paused' | 'archived';

export const MAX_TARGET = 1_000_000_000;
export const MAX_SINGLE_LOG = 100_000;

export interface GoalDefinition {
  readonly id: string;
  readonly title: string;
  readonly kind: GoalKind;
  /** Unit label key, e.g. 'times', 'minutes', 'jap'. */
  readonly unit: string;
  readonly target: number;
  readonly cadence: Cadence;
  readonly timezone: string;
  readonly startDate: LocalDate;
  readonly endDate: LocalDate | null;
  readonly status: GoalStatus;
  /** Shows the digital mala counter. */
  readonly isJap: boolean;
  /** Local 'HH:MM' reminder time, or null. */
  readonly reminderTime: string | null;
  /** 'yatra' = credited automatically when a completed GPS journey is saved (SAN-06); null/absent = not linked. */
  readonly creditSource?: 'yatra' | null;
}

export type Provenance = 'jap' | 'manual' | 'correction' | 'import' | 'auto';

export interface GoalEvent {
  readonly id: string;
  readonly goalId: string;
  /** Signed. Corrections are negative events referencing the original, never edits. */
  readonly delta: number;
  readonly localDate: LocalDate;
  readonly provenance: Provenance;
  readonly correctionOf: string | null;
}

export interface ValidationIssue {
  readonly field: string;
  readonly code: 'REQUIRED' | 'OUT_OF_RANGE' | 'INVALID';
}

/** Validate a goal before it is stored. Returns every problem, empty when valid. */
export function validateGoal(
  g: Pick<
    GoalDefinition,
    'title' | 'kind' | 'target' | 'cadence' | 'startDate' | 'endDate' | 'reminderTime'
  >,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const title = g.title.trim();
  if (title.length === 0) issues.push({ field: 'title', code: 'REQUIRED' });
  if (title.length > 120) issues.push({ field: 'title', code: 'OUT_OF_RANGE' });
  if (!Number.isInteger(g.target) || g.target < 1 || g.target > MAX_TARGET) {
    issues.push({ field: 'target', code: 'OUT_OF_RANGE' });
  }
  if (g.kind === 'binary' && g.target !== 1) issues.push({ field: 'target', code: 'INVALID' });
  if (g.endDate !== null && compareDates(g.endDate, g.startDate) < 0) {
    issues.push({ field: 'endDate', code: 'INVALID' });
  }
  if (g.reminderTime !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(g.reminderTime)) {
    issues.push({ field: 'reminderTime', code: 'INVALID' });
  }
  return issues;
}

/** The date range a goal's current "period" covers for a given day. */
export function periodRange(
  goal: GoalDefinition,
  day: LocalDate,
): { from: LocalDate; to: LocalDate } {
  switch (goal.cadence) {
    case 'daily':
      return { from: day, to: day };
    case 'weekly':
      return weekRange(day);
    case 'monthly':
      return monthRange(day);
    case 'once':
      return { from: goal.startDate, to: goal.endDate ?? '9999-12-31' };
  }
}

export interface Progress {
  readonly total: number;
  readonly target: number;
  readonly done: boolean;
  /** 0..1 for display only; totals above target are kept, never discarded. */
  readonly fraction: number;
  readonly remaining: number;
}

export function evaluate(total: number, target: number): Progress {
  const safeTotal = Math.max(0, total);
  return {
    total: safeTotal,
    target,
    done: safeTotal >= target,
    fraction: target > 0 ? Math.min(1, safeTotal / target) : 0,
    remaining: Math.max(0, target - safeTotal),
  };
}

/** Sum of ledger deltas that fall inside a range (corrections included, as they are just deltas). */
export function totalInRange(events: readonly GoalEvent[], from: LocalDate, to: LocalDate): number {
  let sum = 0;
  for (const e of events) {
    if (compareDates(e.localDate, from) >= 0 && compareDates(e.localDate, to) <= 0) sum += e.delta;
  }
  return sum;
}

/** Is the goal expected to be worked on for `day`? Paused/archived and out-of-range goals are not due. */
export function isDueOn(goal: GoalDefinition, day: LocalDate): boolean {
  if (goal.status !== 'active') return false;
  if (compareDates(day, goal.startDate) < 0) return false;
  if (goal.endDate !== null && compareDates(day, goal.endDate) > 0) return false;
  return true;
}

export type LogCheck =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'NOT_POSITIVE' | 'TOO_LARGE' | 'WOULD_GO_BELOW_ZERO' | 'GOAL_NOT_ACTIVE';
    };

/** May the user add `amount` now? (Archived/paused goals do not accept logs.) */
export function checkLog(goal: GoalDefinition, amount: number): LogCheck {
  if (goal.status !== 'active') return { ok: false, reason: 'GOAL_NOT_ACTIVE' };
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, reason: 'NOT_POSITIVE' };
  if (amount > MAX_SINGLE_LOG) return { ok: false, reason: 'TOO_LARGE' };
  return { ok: true };
}

/**
 * Undo is an explicit, durable CORRECTION event, bounded so a day can never go below zero.
 * `dayTotal` is the current net total of that goal on that local date.
 */
export function checkUndo(dayTotal: number, amount: number): LogCheck {
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, reason: 'NOT_POSITIVE' };
  if (dayTotal - amount < 0) return { ok: false, reason: 'WOULD_GO_BELOW_ZERO' };
  return { ok: true };
}

/**
 * Digital mala maths: with a bead count of 108 per mala, how many full malas and beads into the
 * current one. 0 beads into a mala shows as 0 (not 108).
 */
export function malaProgress(
  total: number,
  beads = 108,
): { malas: number; beadsInCurrent: number } {
  const safe = Math.max(0, Math.floor(total));
  return { malas: Math.floor(safe / beads), beadsInCurrent: safe % beads };
}

/** True when the tap that just landed completed a mala (for the optional haptic). */
export function completedMala(totalAfterTap: number, beads = 108): boolean {
  return totalAfterTap > 0 && totalAfterTap % beads === 0;
}

/** Consecutive-day helper used only for neutral "last logged" display; never a streak/penalty. */
export function lastLoggedDate(events: readonly GoalEvent[]): LocalDate | null {
  let best: LocalDate | null = null;
  for (const e of events) {
    if (e.delta > 0 && (best === null || compareDates(e.localDate, best) > 0)) best = e.localDate;
  }
  return best;
}

export { addDays };
