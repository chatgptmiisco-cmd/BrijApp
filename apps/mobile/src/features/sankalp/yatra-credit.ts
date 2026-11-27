import type { SqlExecutor } from '../../core/storage/migrations.ts';
import { localDateOf } from './dates.ts';

/**
 * Sankalp credit from Yatra (SAN-06, YAT-10). Pure SQL over a transaction executor so it runs in the
 * SAME transaction as saving or deleting the journey: a journey can never be saved without its credit
 * or deleted with its credit left behind.
 *
 * Rules:
 *  - Only a COMPLETED, GPS-recorded journey is eligible. Self-recorded (manual), partial and
 *    abandoned journeys never credit a goal.
 *  - Only ACTIVE goals the person linked to Yatra (`credit_source = 'yatra'`) are credited, by +1.
 *  - A journey credits a goal at most once: the event id is derived deterministically from
 *    (goal, journey) and `UNIQUE(goal_id, source_type, source_id)` backs it up, so retries, crash
 *    recovery and later cloud sync cannot create a second event.
 *  - Deleting the journey appends ONE negative correction per credit (events are append-only; the
 *    original stays). Deleting again reverses nothing more.
 */

export const YATRA_SOURCE = 'yatra';
export const YATRA_REVERSAL_SOURCE = 'yatra-reversal';

export interface CreditableJourney {
  readonly id: string;
  readonly source: 'gps' | 'manual';
  readonly completion: 'completed' | 'partial' | 'abandoned' | null;
}

export function isCreditEligible(j: CreditableJourney): boolean {
  return j.source === 'gps' && j.completion === 'completed';
}

/** FNV-1a 32-bit with a seed, for deterministic ids (not a security control). */
function fnv(input: string, seed: number): number {
  let h = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** A stable, valid UUID (v4 layout) derived from `seed`: same input, same id, always. */
export function deterministicUuid(seed: string): string {
  const words = [0x1234, 0x5678, 0x9abc, 0xdef0].map((s) => fnv(seed, s));
  const hex = words.map((w) => w.toString(16).padStart(8, '0')).join('');
  const chars = hex.split('');
  chars[12] = '4';
  chars[16] = ['8', '9', 'a', 'b'][parseInt(chars[16] as string, 16) % 4] as string;
  const h = chars.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/** Credits every linked active goal once for this journey. Returns the number of events written. */
export async function creditJourneyInTxn(
  txn: SqlExecutor,
  ownerId: string,
  journey: CreditableJourney,
  nowIso: string,
): Promise<number> {
  if (!isCreditEligible(journey)) return 0;
  const goals = await txn.getAllAsync<{ id: string; timezone: string }>(
    `SELECT id, timezone FROM sankalp_definitions
      WHERE owner_id = ? AND status = 'active' AND credit_source = 'yatra'`,
    ownerId,
  );
  const nowMs = Date.parse(nowIso);
  let written = 0;
  for (const goal of goals) {
    const before = await txn.getAllAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM sankalp_events WHERE goal_id = ? AND source_type = ? AND source_id = ?`,
      goal.id,
      YATRA_SOURCE,
      journey.id,
    );
    if ((before[0]?.n ?? 0) > 0) continue; // already credited: never twice
    await txn.runAsync(
      `INSERT OR IGNORE INTO sankalp_events
         (id, goal_id, owner_id, delta, local_date, timezone, occurred_at, provenance, source_type, source_id)
       VALUES (?, ?, ?, 1, ?, ?, ?, 'auto', ?, ?)`,
      deterministicUuid(`credit:${goal.id}:${journey.id}`),
      goal.id,
      ownerId,
      localDateOf(nowMs, goal.timezone),
      goal.timezone,
      nowIso,
      YATRA_SOURCE,
      journey.id,
    );
    written += 1;
  }
  return written;
}

/** Appends one negative correction for each credit this journey produced and nobody has reversed yet. */
export async function reverseJourneyCreditInTxn(
  txn: SqlExecutor,
  ownerId: string,
  journeyId: string,
  nowIso: string,
): Promise<number> {
  const credits = await txn.getAllAsync<{
    id: string;
    goal_id: string;
    local_date: string;
    timezone: string;
  }>(
    `SELECT e.id, e.goal_id, e.local_date, e.timezone FROM sankalp_events e
      WHERE e.owner_id = ? AND e.source_type = ? AND e.source_id = ?
        AND NOT EXISTS (SELECT 1 FROM sankalp_events c WHERE c.correction_of = e.id)`,
    ownerId,
    YATRA_SOURCE,
    journeyId,
  );
  for (const credit of credits) {
    await txn.runAsync(
      `INSERT OR IGNORE INTO sankalp_events
         (id, goal_id, owner_id, delta, local_date, timezone, occurred_at, provenance, correction_of, source_type, source_id)
       VALUES (?, ?, ?, -1, ?, ?, ?, 'correction', ?, ?, ?)`,
      deterministicUuid(`reverse:${credit.goal_id}:${journeyId}`),
      credit.goal_id,
      ownerId,
      credit.local_date,
      credit.timezone,
      nowIso,
      credit.id,
      YATRA_REVERSAL_SOURCE,
      journeyId,
    );
  }
  return credits.length;
}
