import { getDatabase } from '@/core/storage/database';
import { type LocalDate } from './dates';
import { SQL_DAILY_TOTALS, SQL_LAST_UNDOABLE, SQL_UPDATE_GOAL } from './sankalp-sql';
import {
  type Cadence,
  type GoalDefinition,
  type GoalKind,
  type GoalStatus,
  type Provenance,
} from './sankalp-logic';

interface GoalRow {
  id: string;
  title: string;
  kind: GoalKind;
  unit: string;
  target: number;
  cadence: Cadence;
  timezone: string;
  start_date: string;
  end_date: string | null;
  status: GoalStatus;
  is_jap: number;
  credit_source: string | null;
  reminder_time: string | null;
}

const toGoal = (r: GoalRow): GoalDefinition => ({
  id: r.id,
  title: r.title,
  kind: r.kind,
  unit: r.unit,
  target: r.target,
  cadence: r.cadence,
  timezone: r.timezone,
  startDate: r.start_date,
  endDate: r.end_date,
  status: r.status,
  isJap: r.is_jap === 1,
  creditSource: r.credit_source === 'yatra' ? 'yatra' : null,
  reminderTime: r.reminder_time,
});

export interface NewEvent {
  readonly id: string;
  readonly goalId: string;
  readonly delta: number;
  readonly localDate: LocalDate;
  readonly timezone: string;
  readonly occurredAt: string;
  readonly provenance: Provenance;
  readonly correctionOf: string | null;
}

export const sankalpRepository = {
  async listGoals(ownerId: string): Promise<GoalDefinition[]> {
    const { db } = await getDatabase();
    const rows = await db.getAllAsync<GoalRow>(
      `SELECT id, title, kind, unit, target, cadence, timezone, start_date, end_date, status, is_jap, credit_source, reminder_time
       FROM sankalp_definitions WHERE owner_id = ?
       ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END, created_at`,
      ownerId,
    );
    return rows.map(toGoal);
  },

  async getGoal(ownerId: string, id: string): Promise<GoalDefinition | null> {
    const { db } = await getDatabase();
    const row = await db.getFirstAsync<GoalRow>(
      `SELECT id, title, kind, unit, target, cadence, timezone, start_date, end_date, status, is_jap, credit_source, reminder_time
       FROM sankalp_definitions WHERE owner_id = ? AND id = ?`,
      ownerId,
      id,
    );
    return row ? toGoal(row) : null;
  },

  async createGoal(ownerId: string, goal: GoalDefinition): Promise<void> {
    const { db } = await getDatabase();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO sankalp_definitions
         (id, owner_id, title, kind, unit, target, cadence, timezone, start_date, end_date, status, is_jap, credit_source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      goal.id,
      ownerId,
      goal.title.trim(),
      goal.kind,
      goal.unit,
      goal.target,
      goal.cadence,
      goal.timezone,
      goal.startDate,
      goal.endDate,
      goal.status,
      goal.isJap ? 1 : 0,
      goal.creditSource ?? null,
      now,
      now,
    );
  },

  /** Edits title and target (see SQL_UPDATE_GOAL). Returns false if nothing was changed. */
  async updateGoal(ownerId: string, id: string, title: string, target: number): Promise<boolean> {
    const { db } = await getDatabase();
    const result = await db.runAsync(
      SQL_UPDATE_GOAL,
      title.trim(),
      target,
      new Date().toISOString(),
      ownerId,
      id,
    );
    return (result as { changes?: number }).changes === 1;
  },

  /** Sets (or clears with null) the daily reminder time of a goal. */
  async setReminder(ownerId: string, id: string, time: string | null): Promise<void> {
    const { db } = await getDatabase();
    await db.runAsync(
      `UPDATE sankalp_definitions SET reminder_time = ?, updated_at = ?, version = version + 1
       WHERE owner_id = ? AND id = ?`,
      time,
      new Date().toISOString(),
      ownerId,
      id,
    );
  },

  async setStatus(ownerId: string, id: string, status: GoalStatus): Promise<void> {
    const { db } = await getDatabase();
    await db.runAsync(
      `UPDATE sankalp_definitions SET status = ?, updated_at = ?, version = version + 1
       WHERE owner_id = ? AND id = ?`,
      status,
      new Date().toISOString(),
      ownerId,
      id,
    );
  },

  /** Deletes the goal and (by cascade) all of its private events. */
  async deleteGoal(ownerId: string, id: string): Promise<void> {
    const { db } = await getDatabase();
    await db.runAsync('DELETE FROM sankalp_definitions WHERE owner_id = ? AND id = ?', ownerId, id);
  },

  /** Durable append: resolves only after the row is committed. */
  async appendEvent(ownerId: string, e: NewEvent): Promise<void> {
    const { db } = await getDatabase();
    await db.runAsync(
      `INSERT INTO sankalp_events
         (id, goal_id, owner_id, delta, local_date, timezone, occurred_at, provenance, correction_of)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      e.id,
      e.goalId,
      ownerId,
      e.delta,
      e.localDate,
      e.timezone,
      e.occurredAt,
      e.provenance,
      e.correctionOf,
    );
  },

  async totalInRange(
    ownerId: string,
    goalId: string,
    from: LocalDate,
    to: LocalDate,
  ): Promise<number> {
    const { db } = await getDatabase();
    const row = await db.getFirstAsync<{ s: number | null }>(
      `SELECT SUM(delta) AS s FROM sankalp_events
       WHERE owner_id = ? AND goal_id = ? AND local_date BETWEEN ? AND ?`,
      ownerId,
      goalId,
      from,
      to,
    );
    return row?.s ?? 0;
  },

  async lifetimeTotal(ownerId: string, goalId: string): Promise<number> {
    const { db } = await getDatabase();
    const row = await db.getFirstAsync<{ s: number | null }>(
      'SELECT SUM(delta) AS s FROM sankalp_events WHERE owner_id = ? AND goal_id = ?',
      ownerId,
      goalId,
    );
    return row?.s ?? 0;
  },

  async dailyTotals(
    ownerId: string,
    goalId: string,
    from: LocalDate,
    to: LocalDate,
  ): Promise<Record<LocalDate, number>> {
    const { db } = await getDatabase();
    const rows = await db.getAllAsync<{ local_date: string; s: number }>(
      SQL_DAILY_TOTALS,
      ownerId,
      goalId,
      from,
      to,
    );
    return Object.fromEntries(rows.map((r) => [r.local_date, r.s]));
  },

  /** Latest positive event of the day that has not already been corrected (target of Undo). */
  async lastUndoableEvent(
    ownerId: string,
    goalId: string,
    localDate: LocalDate,
  ): Promise<{ id: string; delta: number } | null> {
    const { db } = await getDatabase();
    return db.getFirstAsync<{ id: string; delta: number }>(
      SQL_LAST_UNDOABLE,
      ownerId,
      goalId,
      localDate,
    );
  },
};
