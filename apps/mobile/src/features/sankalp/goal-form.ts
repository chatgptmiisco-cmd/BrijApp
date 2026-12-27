import type { NewGoalInput } from '../../stores/sankalp-store.ts';
import type { Cadence, GoalKind } from './sankalp-logic.ts';

/**
 * The one copy of how the "new Sankalp" form turns into a goal and how a refused save turns into field
 * errors, shared by the phone and web screens. Saving itself is `useSankalpStore.createGoal`.
 */
export interface GoalFormValues {
  name: string;
  kind: GoalKind;
  /** Raw text from the target field; empty means 0 (which the store refuses). */
  target: string;
  cadence: Cadence;
  isJap: boolean;
  creditYatra: boolean;
}

export function buildNewGoalInput(f: GoalFormValues): NewGoalInput {
  return {
    title: f.name,
    kind: f.kind,
    unit: f.isJap ? 'jap' : f.creditYatra && f.kind === 'count' ? 'journeys' : f.kind === 'duration' ? 'minutes' : 'times',
    target: Number(f.target || '0'),
    cadence: f.cadence,
    isJap: f.isJap,
    // Automatic Yatra credit is for plain count goals only, never for Jap.
    ...(f.creditYatra && f.kind === 'count' && !f.isJap ? { creditSource: 'yatra' as const } : {}),
  };
}

export type GoalSaveFailure = { issues: readonly { field: string }[] } | { error: string };
export interface GoalFormErrors {
  name?: 'name';
  target?: 'target';
  form?: 'storage';
}

/** Which message keys the screen should show for a refused save: name, target, or a storage problem. */
export function goalFormErrors(result: GoalSaveFailure): GoalFormErrors {
  if ('issues' in result) {
    return {
      name: result.issues.some((i) => i.field === 'title') ? 'name' : undefined,
      target: result.issues.some((i) => i.field === 'target') ? 'target' : undefined,
    };
  }
  return { form: 'storage' };
}
