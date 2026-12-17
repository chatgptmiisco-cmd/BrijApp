import { track } from '@/core/analytics/analytics-runtime';
import { requestSync } from '@/core/sync/cloud-sync';
import { i18n } from '@/i18n';
import { isValidReminderTime } from '@/features/sankalp/reminders';
import { reminderPermission, syncReminders } from '@/features/sankalp/reminders-service';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { ownerLifecycle } from '@/core/identity/owner-lifecycle';
import { createLogger } from '@/core/telemetry/logger';
import { localDateOf, type LocalDate } from '@/features/sankalp/dates';
import {
  checkLog,
  evaluate,
  isDueOn,
  periodRange,
  validateGoal,
  type GoalDefinition,
  type GoalStatus,
  type Progress,
  type Provenance,
  type ValidationIssue,
} from '@/features/sankalp/sankalp-logic';
import { sankalpRepository } from '@/features/sankalp/sankalp-repository';
import { useIdentityStore } from '@/stores/identity-store';

const log = createLogger('sankalp');

/** The device's current IANA zone; Asia/Kolkata (the pilot geography) if it cannot be read. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

export interface NewGoalInput {
  title: string;
  kind: GoalDefinition['kind'];
  unit: string;
  target: number;
  cadence: GoalDefinition['cadence'];
  isJap: boolean;
  /** Opt in to automatic credit from completed Yatra journeys (count goals only). */
  creditSource?: 'yatra';
}

type CreateResult =
  | { ok: true; id: string }
  | { ok: false; issues: ValidationIssue[] }
  | { ok: false; error: 'NO_OWNER' | 'STORAGE' };

interface SankalpState {
  readonly loadedForOwner: string | null;
  readonly loading: boolean;
  readonly goals: readonly GoalDefinition[];
  /** Progress of each goal's CURRENT period (day / week / month / cumulative), derived from SQL. */
  readonly progress: Readonly<Record<string, Progress>>;
  load(ownerId: string): Promise<void>;
  refresh(): Promise<void>;
  /** Drop everything held in memory (owner change). Durable data stays in SQLite for its owner. */
  reset(): void;
  createGoal(input: NewGoalInput): Promise<CreateResult>;
  /** Opt in to (or clear with null) a daily reminder. Asks the OS for permission only when enabling. */
  setReminder(goalId: string, time: string | null): Promise<'ok' | 'denied' | 'unavailable' | 'error'>;
  setStatus(goalId: string, status: GoalStatus): Promise<boolean>;
  /** Edit title and target. Kind and cadence cannot change. Returns validation issues instead of saving bad input. */
  editGoal(goalId: string, title: string, target: number): Promise<'ok' | 'invalid' | 'error'>;
  deleteGoal(goalId: string): Promise<boolean>;
  /** Add `amount` (positive). Optimistic; rolled back if the durable write fails. */
  log(goalId: string, amount: number, provenance: Provenance): Promise<boolean>;
  /** Undo the latest uncorrected entry of today as an explicit correction event. */
  undoLast(goalId: string): Promise<boolean>;
}

function ownerOrNull(): string | null {
  return useIdentityStore.getState().ownerId;
}

// All durable writes are serialised so rapid taps are appended in order and never interleave.
let writeQueue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => undefined);
  return run;
}

export const useSankalpStore = create<SankalpState>()((set, get) => {
  const computeProgress = async (ownerId: string, goal: GoalDefinition): Promise<Progress> => {
    const today = localDateOf(Date.now(), goal.timezone);
    const { from, to } = periodRange(goal, today);
    return evaluate(await sankalpRepository.totalInRange(ownerId, goal.id, from, to), goal.target);
  };

  const adjustProgress = (goalId: string, delta: number) => {
    const goal = get().goals.find((g) => g.id === goalId);
    const current = get().progress[goalId];
    if (!goal || !current) return;
    set({
      progress: { ...get().progress, [goalId]: evaluate(current.total + delta, goal.target) },
    });
  };

  return {
    loadedForOwner: null,
    loading: false,
    goals: [],
    progress: {},

    async load(ownerId) {
      set({ loading: true });
      try {
        const goals = await sankalpRepository.listGoals(ownerId);
        const entries = await Promise.all(
          goals.map(async (g) => [g.id, await computeProgress(ownerId, g)] as const),
        );
        set({
          goals,
          progress: Object.fromEntries(entries),
          loadedForOwner: ownerId,
          loading: false,
        });
        // keep the phone's scheduled reminders in step with the goals (pause/archive/delete remove them)
        void syncReminders(goals, { title: i18n.t('common.appName'), body: i18n.t('ui.reminderBody') });
      } catch (error) {
        log.error('could not load sankalps', error);
        set({ goals: [], progress: {}, loadedForOwner: ownerId, loading: false });
      }
    },

    reset() {
      set({ loadedForOwner: null, loading: false, goals: [], progress: {} });
    },

    async setReminder(goalId, time) {
      const owner = ownerOrNull();
      if (!owner) return 'error';
      if (time !== null) {
        if (!isValidReminderTime(time)) return 'error';
        const permission = await reminderPermission(true);
        if (permission !== 'ok') return permission; // never save a reminder that cannot be shown
      }
      try {
        await sankalpRepository.setReminder(owner, goalId, time);
        await get().load(owner);
        return 'ok';
      } catch (error) {
        log.error('could not save the reminder', error);
        return 'error';
      }
    },

    async refresh() {
      const owner = ownerOrNull();
      if (owner) await get().load(owner);
    },

    async createGoal(input) {
      const owner = ownerOrNull();
      if (!owner) return { ok: false, error: 'NO_OWNER' };
      const timezone = deviceTimeZone();
      const startDate = localDateOf(Date.now(), timezone);
      const draft = {
        title: input.title,
        kind: input.kind,
        target: input.kind === 'binary' ? 1 : input.target,
        cadence: input.cadence,
        startDate,
        endDate: null,
        reminderTime: null,
      } as const;
      const issues = validateGoal(draft);
      if (issues.length > 0) return { ok: false, issues };

      const goal: GoalDefinition = {
        id: randomUUID(),
        title: input.title.trim(),
        kind: input.kind,
        unit: input.unit,
        target: draft.target,
        cadence: input.cadence,
        timezone,
        startDate,
        endDate: null,
        status: 'active',
        isJap: input.isJap,
        creditSource: input.kind === 'count' && !input.isJap ? (input.creditSource ?? null) : null,
        reminderTime: null,
      };
      try {
        await sankalpRepository.createGoal(owner, goal); // durable before it appears
        await get().load(owner);
        requestSync();
        track('sankalp_create', { kind: goal.isJap ? 'jaap' : goal.kind });
        return { ok: true, id: goal.id };
      } catch (error) {
        log.error('could not create sankalp', error);
        return { ok: false, error: 'STORAGE' };
      }
    },

    async editGoal(goalId, title, target) {
      const owner = ownerOrNull();
      const goal = get().goals.find((g) => g.id === goalId);
      if (!owner || !goal) return 'error';
      const issues = validateGoal({
        title,
        kind: goal.kind,
        target: goal.kind === 'binary' ? 1 : target,
        cadence: goal.cadence,
        startDate: goal.startDate,
        endDate: goal.endDate,
        reminderTime: goal.reminderTime,
      });
      if (issues.length > 0) return 'invalid';
      try {
        const changed = await sankalpRepository.updateGoal(
          owner,
          goalId,
          title,
          goal.kind === 'binary' ? 1 : target,
        );
        if (!changed) return 'error';
        await get().load(owner);
        return 'ok';
      } catch (error) {
        log.error('could not edit the sankalp', error);
        return 'error';
      }
    },

    async setStatus(goalId, status) {
      const owner = ownerOrNull();
      if (!owner) return false;
      try {
        await sankalpRepository.setStatus(owner, goalId, status);
        await get().load(owner);
        return true;
      } catch (error) {
        log.error('could not change sankalp status', error);
        return false;
      }
    },

    async deleteGoal(goalId) {
      const owner = ownerOrNull();
      if (!owner) return false;
      try {
        await sankalpRepository.deleteGoal(owner, goalId);
        await get().load(owner);
        return true;
      } catch (error) {
        log.error('could not delete sankalp', error);
        return false;
      }
    },

    async log(goalId, amount, provenance) {
      const owner = ownerOrNull();
      const goal = get().goals.find((g) => g.id === goalId);
      if (!owner || !goal || !checkLog(goal, amount).ok) return false;
      const occurred = Date.now();
      const event = {
        id: randomUUID(),
        goalId,
        delta: amount,
        localDate: localDateOf(occurred, goal.timezone) as LocalDate,
        timezone: goal.timezone,
        occurredAt: new Date(occurred).toISOString(),
        provenance,
        correctionOf: null,
      };
      adjustProgress(goalId, amount); // instant feedback…
      try {
        await enqueue(() => sankalpRepository.appendEvent(owner, event)); // …confirmed by a durable write
        requestSync();
        return true;
      } catch (error) {
        log.error('could not record entry; rolling back', error);
        adjustProgress(goalId, -amount); // never show a count that was not saved
        return false;
      }
    },

    async undoLast(goalId) {
      const owner = ownerOrNull();
      const goal = get().goals.find((g) => g.id === goalId);
      if (!owner || !goal || !isDueOn(goal, localDateOf(Date.now(), goal.timezone))) return false;
      try {
        return await enqueue(async () => {
          const occurred = Date.now();
          const localDate = localDateOf(occurred, goal.timezone);
          const target = await sankalpRepository.lastUndoableEvent(owner, goalId, localDate);
          if (!target) return false; // nothing to undo today: cannot go below zero
          await sankalpRepository.appendEvent(owner, {
            id: randomUUID(),
            goalId,
            delta: -target.delta,
            localDate,
            timezone: goal.timezone,
            occurredAt: new Date(occurred).toISOString(),
            provenance: 'correction',
            correctionOf: target.id,
          });
          adjustProgress(goalId, -target.delta);
          return true;
        });
      } catch (error) {
        log.error('could not undo entry', error);
        return false;
      }
    },
  };
});

// A different owner must never see the previous owner's goals, even for an instant.
ownerLifecycle.register('sankalp', () => useSankalpStore.getState().reset());
