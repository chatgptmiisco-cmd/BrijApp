/**
 * Sankalp reminders (SAN-01/08). Pure planning; the notification calls live in reminders-service.ts.
 *
 * Rules: reminders are opt-in per goal and private; the notification text is generic and NEVER
 * contains the goal's name (lock-screen privacy, SAN-T09); only ACTIVE goals remind (pausing,
 * archiving or deleting a goal removes its reminder); one repeating daily reminder per goal.
 */

export const REMINDER_ID_PREFIX = 'sankalp-';

/** One-tap choices. A custom time can be added later; presets avoid needing a native time picker. */
export const REMINDER_PRESETS = ['06:00', '07:00', '08:00', '12:00', '18:00', '20:00', '21:00'] as const;

export function parseReminderTime(value: string | null | undefined): { hour: number; minute: number } | null {
  if (typeof value !== 'string') return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

export function isValidReminderTime(value: string): boolean {
  return parseReminderTime(value) !== null;
}

export function reminderIdFor(goalId: string): string {
  return `${REMINDER_ID_PREFIX}${goalId}`;
}

export interface ReminderGoal {
  readonly id: string;
  readonly status: string;
  readonly reminderTime: string | null;
}

export interface ReminderPlan {
  /** Notification identifiers (ours only) to cancel before scheduling. */
  readonly cancel: readonly string[];
  readonly schedule: readonly { id: string; hour: number; minute: number }[];
}

/**
 * Makes the device schedule match the goals, idempotently: cancel every reminder of ours that
 * exists, then schedule exactly the wanted ones. Notifications from anything else are never touched.
 */
export function planReminderSync(goals: readonly ReminderGoal[], scheduledIds: readonly string[]): ReminderPlan {
  const cancel = scheduledIds.filter((id) => id.startsWith(REMINDER_ID_PREFIX));
  const schedule: { id: string; hour: number; minute: number }[] = [];
  for (const goal of goals) {
    if (goal.status !== 'active') continue;
    const time = parseReminderTime(goal.reminderTime);
    if (!time) continue;
    schedule.push({ id: reminderIdFor(goal.id), hour: time.hour, minute: time.minute });
  }
  return { cancel, schedule };
}
