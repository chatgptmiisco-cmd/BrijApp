import {
  applyFix,
  breakSegment,
  DEFAULT_TRACKING_CONFIG,
  initialTrackingState,
  parseSnapshot,
  restoreState,
  snapshotOf,
} from '@mera-braj/tracking-core';
import type { Fix, FixOutcome, SegmentBreakReason, TrackingConfig } from '@mera-braj/tracking-core';
import type { MigrationDb } from '../../core/storage/migrations.ts';
import { creditJourneyInTxn, reverseJourneyCreditInTxn } from '../sankalp/yatra-credit.ts';
import { canDiscard, transition } from './session-machine.ts';
import type { SessionEvent, SessionState } from './session-machine.ts';

/**
 * Durable journey storage. Depends only on a plain SQL interface (no Expo), so the durability rules
 * are tested on a real SQLite engine. Rules enforced here:
 *  - a batch of fixes is processed AND persisted in ONE transaction: after a crash the points and
 *    the summary that describes them are either both there or both absent;
 *  - rejected fixes are never stored; a stopped session ignores (and does not keep) incoming fixes;
 *  - state changes are compare-and-set against the stored state, so a stale caller cannot corrupt it;
 *  - finishing is idempotent and never loses points; nothing is ever interpolated.
 */

export type Completion = 'completed' | 'partial' | 'abandoned';

export interface SessionRow {
  readonly id: string;
  readonly ownerId: string;
  readonly name: string;
  readonly source: 'gps' | 'manual';
  readonly state: SessionState;
  readonly routeRef: string | null;
  readonly startedAt: string;
  readonly endedAt: string | null;
  readonly lastUpdateAt: string | null;
  readonly distanceM: number;
  readonly activeMs: number;
  readonly manualDistanceM: number | null;
  readonly segmentNo: number;
  readonly acceptedCount: number;
  readonly degradedCount: number;
  readonly rejectedCount: number;
  readonly uncertain: boolean;
  readonly completion: Completion | null;
  readonly note: string | null;
  readonly timezone: string;
  /** Accuracy (m) and capture time (ms) of the last accepted fix, from the stored snapshot. */
  readonly lastAccuracyM: number | null;
  readonly lastFixAtMs: number | null;
}

interface Raw {
  id: string;
  owner_id: string;
  name: string;
  source: 'gps' | 'manual';
  state: SessionState;
  route_ref: string | null;
  started_at: string;
  ended_at: string | null;
  last_update_at: string | null;
  distance_m: number;
  active_ms: number;
  manual_distance_m: number | null;
  segment_no: number;
  accepted_count: number;
  degraded_count: number;
  rejected_count: number;
  uncertain: number;
  completion: Completion | null;
  note: string | null;
  timezone: string;
  tracking_json: string | null;
}

const COLUMNS = `id, owner_id, name, source, state, route_ref, started_at, ended_at, last_update_at,
  distance_m, active_ms, manual_distance_m, segment_no, accepted_count, degraded_count,
  rejected_count, uncertain, completion, note, timezone, tracking_json`;

const toRow = (r: Raw): SessionRow => {
  const snap = r.tracking_json ? parseSnapshot(r.tracking_json) : null;
  return {
    id: r.id,
    ownerId: r.owner_id,
    name: r.name,
    source: r.source,
    state: r.state,
    routeRef: r.route_ref,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    lastUpdateAt: r.last_update_at,
    distanceM: r.distance_m,
    activeMs: r.active_ms,
    manualDistanceM: r.manual_distance_m,
    segmentNo: r.segment_no,
    acceptedCount: r.accepted_count,
    degradedCount: r.degraded_count,
    rejectedCount: r.rejected_count,
    uncertain: r.uncertain === 1,
    completion: r.completion,
    note: r.note,
    timezone: r.timezone,
    lastAccuracyM: snap?.lastAccepted?.accuracyM ?? null,
    lastFixAtMs: snap?.lastAccepted?.timestampMs ?? null,
  };
};

export class ActiveSessionExistsError extends Error {
  constructor() {
    super('A journey is already open for this owner');
    this.name = 'ActiveSessionExistsError';
  }
}

export class StaleStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaleStateError';
  }
}

const changesOf = (result: unknown): number =>
  Number((result as { changes?: number | bigint } | null)?.changes ?? 0);

export async function getSession(
  db: MigrationDb,
  ownerId: string,
  id: string,
): Promise<SessionRow | null> {
  const rows = await db.getAllAsync<Raw>(
    `SELECT ${COLUMNS} FROM local_sessions WHERE owner_id = ? AND id = ?`,
    ownerId,
    id,
  );
  return rows[0] ? toRow(rows[0]) : null;
}

export async function getOpenSession(db: MigrationDb, ownerId: string): Promise<SessionRow | null> {
  const rows = await db.getAllAsync<Raw>(
    `SELECT ${COLUMNS} FROM local_sessions WHERE owner_id = ?
       AND state IN ('PREPARING','RECORDING','PAUSED','INTERRUPTED','FINISHING') LIMIT 1`,
    ownerId,
  );
  return rows[0] ? toRow(rows[0]) : null;
}

/** Creates the open journey in PREPARING with its first segment. At most one open journey per owner. */
export async function createGpsSession(
  db: MigrationDb,
  input: {
    id: string;
    ownerId: string;
    name: string;
    routeRef: string | null;
    timezone: string;
    now: string;
    config?: TrackingConfig;
  },
): Promise<void> {
  const config = input.config ?? DEFAULT_TRACKING_CONFIG;
  try {
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync(
        `INSERT INTO local_sessions
           (id, owner_id, name, source, state, route_ref, started_at, last_update_at, config_version,
            tracking_json, timezone, created_at, updated_at)
         VALUES (?, ?, ?, 'gps', 'PREPARING', ?, ?, ?, ?, ?, ?, ?, ?)`,
        input.id,
        input.ownerId,
        input.name.trim(),
        input.routeRef,
        input.now,
        input.now,
        config.version,
        JSON.stringify(snapshotOf(initialTrackingState(config))),
        input.timezone,
        input.now,
        input.now,
      );
      await txn.runAsync(
        `INSERT INTO local_segments (session_id, segment_no, break_reason, started_at)
         VALUES (?, 1, 'START', ?)`,
        input.id,
        input.now,
      );
    });
  } catch (error) {
    if (/UNIQUE|constraint/i.test(String((error as Error)?.message)))
      throw new ActiveSessionExistsError();
    throw error;
  }
}

export interface BatchResult {
  /** False when the session was not RECORDING: the fixes were ignored and NOT retained. */
  readonly applied: boolean;
  readonly stored: number;
  readonly rejected: number;
  readonly outcomes: readonly FixOutcome[];
}

/**
 * Process a chronologically-sorted batch of fixes and persist the accepted ones with the updated
 * summary in a single transaction.
 */
export async function applyBatch(
  db: MigrationDb,
  ownerId: string,
  sessionId: string,
  fixes: readonly Fix[],
  now: string,
  config: TrackingConfig = DEFAULT_TRACKING_CONFIG,
): Promise<BatchResult> {
  let result: BatchResult = { applied: false, stored: 0, rejected: 0, outcomes: [] };

  await db.withExclusiveTransactionAsync(async (txn) => {
    const rows = await txn.getAllAsync<Raw>(
      `SELECT ${COLUMNS} FROM local_sessions WHERE owner_id = ? AND id = ?`,
      ownerId,
      sessionId,
    );
    const row = rows[0];
    // The stored state is the authoritative stop marker (works in a cold background runtime too).
    if (!row || row.state !== 'RECORDING') return;

    const snapshot = row.tracking_json ? parseSnapshot(row.tracking_json) : null;
    let state = snapshot ? restoreState(snapshot, config) : initialTrackingState(config);

    const ordered = [...fixes].sort((a, b) => a.timestampMs - b.timestampMs);
    const outcomes: FixOutcome[] = [];
    let stored = 0;
    let rejected = 0;

    for (const fix of ordered) {
      const before = state.segmentNo;
      const [next, outcome] = applyFix(state, fix, config);
      state = next;
      outcomes.push(outcome);

      if (outcome.kind === 'rejected') {
        rejected += 1;
        continue;
      }
      if (outcome.kind === 'segment-break') {
        await txn.runAsync(
          `INSERT OR IGNORE INTO local_segments (session_id, segment_no, break_reason, started_at)
           VALUES (?, ?, ?, ?)`,
          sessionId,
          state.segmentNo,
          outcome.reason,
          new Date(fix.timestampMs).toISOString(),
        );
      } else if (state.segmentNo !== before) {
        throw new Error('segment changed without a break outcome');
      }
      const quality = (fix.accuracyM ?? Infinity) <= config.goodAccuracyM ? 'good' : 'degraded';
      await txn.runAsync(
        `INSERT OR IGNORE INTO local_points
           (id, session_id, segment_no, seq, latitude, longitude, captured_at_ms, accuracy_m, quality)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        fix.id,
        sessionId,
        state.segmentNo,
        state.acceptedCount,
        fix.latitude,
        fix.longitude,
        fix.timestampMs,
        fix.accuracyM ?? 0,
        quality,
      );
      stored += 1;
    }

    await txn.runAsync(
      `UPDATE local_sessions SET distance_m = ?, active_ms = ?, segment_no = ?, accepted_count = ?,
         degraded_count = ?, rejected_count = ?, uncertain = ?, tracking_json = ?,
         last_update_at = ?, updated_at = ?
       WHERE id = ? AND owner_id = ?`,
      state.distanceM,
      state.activeMs,
      state.segmentNo,
      state.acceptedCount,
      state.degradedCount,
      state.rejectedCount,
      state.uncertain ? 1 : 0,
      JSON.stringify(snapshotOf(state)),
      now,
      now,
      sessionId,
      ownerId,
    );
    result = { applied: true, stored, rejected, outcomes };
  });

  return result;
}

/** Break the current segment (pause / interruption) and persist it; the next fix starts fresh. */
async function persistBreak(
  txn: MigrationDb,
  row: Raw,
  reason: Exclude<SegmentBreakReason, 'START' | 'GAP' | 'JUMP'>,
  now: string,
  config: TrackingConfig,
): Promise<void> {
  const snapshot = row.tracking_json ? parseSnapshot(row.tracking_json) : null;
  const state = breakSegment(
    snapshot ? restoreState(snapshot, config) : initialTrackingState(config),
    reason,
  );
  await txn.runAsync(
    `INSERT OR IGNORE INTO local_segments (session_id, segment_no, break_reason, started_at)
     VALUES (?, ?, ?, ?)`,
    row.id,
    state.segmentNo,
    reason,
    now,
  );
  await txn.runAsync(
    `UPDATE local_sessions SET segment_no = ?, uncertain = ?, tracking_json = ? WHERE id = ?`,
    state.segmentNo,
    state.uncertain ? 1 : 0,
    JSON.stringify(snapshotOf(state)),
    row.id,
  );
}

/**
 * Apply a state-machine event with compare-and-set against the stored state. PAUSE and INTERRUPT
 * also record the segment break, so the two sides are never joined by a line.
 */
export async function applyEvent(
  db: MigrationDb,
  ownerId: string,
  sessionId: string,
  event: Exclude<SessionEvent, 'FINALIZED'>,
  now: string,
  config: TrackingConfig = DEFAULT_TRACKING_CONFIG,
): Promise<SessionState> {
  let next: SessionState = 'PREPARING';
  await db.withExclusiveTransactionAsync(async (txn) => {
    const rows = await txn.getAllAsync<Raw>(
      `SELECT ${COLUMNS} FROM local_sessions WHERE owner_id = ? AND id = ?`,
      ownerId,
      sessionId,
    );
    const row = rows[0];
    if (!row) throw new StaleStateError('Journey no longer exists');
    next = transition(row.state, event);
    const res = await txn.runAsync(
      `UPDATE local_sessions SET state = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND state = ?`,
      next,
      now,
      sessionId,
      ownerId,
      row.state,
    );
    if (changesOf(res) !== 1) throw new StaleStateError('Journey state changed concurrently');
    if (event === 'PAUSE') await persistBreak(txn as MigrationDb, row, 'PAUSE', now, config);
    if (event === 'INTERRUPT')
      await persistBreak(txn as MigrationDb, row, 'INTERRUPTION', now, config);
  });
  return next;
}

/**
 * Finish and save. Idempotent: calling it again after a crash mid-finish completes the same
 * result. All collected points are kept; the completion label is the user's own (YAT-06).
 */
export async function finishSession(
  db: MigrationDb,
  ownerId: string,
  sessionId: string,
  completion: Completion,
  now: string,
): Promise<void> {
  await db.withExclusiveTransactionAsync(async (txn) => {
    const rows = await txn.getAllAsync<Raw>(
      `SELECT ${COLUMNS} FROM local_sessions WHERE owner_id = ? AND id = ?`,
      ownerId,
      sessionId,
    );
    const row = rows[0];
    if (!row) throw new StaleStateError('Journey no longer exists');
    if (row.state === 'SAVED_LOCAL') return; // already finalised
    let state: SessionState = row.state;
    if (state === 'RECORDING' || state === 'PAUSED' || state === 'INTERRUPTED') {
      state = transition(state, 'FINISH');
    }
    if (state !== 'FINISHING') throw new StaleStateError(`Cannot finish from ${row.state}`);
    transition(state, 'FINALIZED');
    await txn.runAsync(
      `UPDATE local_sessions SET state = 'SAVED_LOCAL', completion = ?, ended_at = ?, updated_at = ?
       WHERE id = ? AND owner_id = ?`,
      completion,
      now,
      now,
      sessionId,
      ownerId,
    );
    // Same transaction: a completed GPS journey credits the goals linked to Yatra (SAN-06), once.
    await creditJourneyInTxn(txn, ownerId, { id: sessionId, source: row.source, completion }, now);
  });
}

/** Discard an open journey and every point it collected (the caller confirms with the user first). */
export async function discardSession(
  db: MigrationDb,
  ownerId: string,
  sessionId: string,
): Promise<boolean> {
  let removed = false;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const rows = await txn.getAllAsync<Raw>(
      `SELECT ${COLUMNS} FROM local_sessions WHERE owner_id = ? AND id = ?`,
      ownerId,
      sessionId,
    );
    const row = rows[0];
    if (!row) return;
    // a journey in PREPARING with nothing recorded can also be cleaned up (failed start / recovery)
    const emptyPreparing = row.state === 'PREPARING' && row.accepted_count === 0;
    if (!canDiscard(row.state) && !emptyPreparing) return;
    const res = await txn.runAsync(
      'DELETE FROM local_sessions WHERE id = ? AND owner_id = ?',
      sessionId,
      ownerId,
    );
    removed = changesOf(res) === 1;
  });
  return removed;
}

export interface ManualInput {
  readonly id: string;
  readonly ownerId: string;
  readonly name: string;
  readonly startedAt: string; // ISO; may be approximate (date only is fine)
  readonly distanceKm: number;
  readonly completion: Completion;
  readonly note: string | null;
  readonly timezone: string;
  readonly now: string;
}

/** YAT-08: a self-recorded past journey. Never carries GPS data and is never labelled as GPS. */
export async function createManualSession(db: MigrationDb, m: ManualInput): Promise<void> {
  await db.runAsync(
    `INSERT INTO local_sessions
       (id, owner_id, name, source, state, started_at, ended_at, manual_distance_m, completion, note,
        timezone, created_at, updated_at)
     VALUES (?, ?, ?, 'manual', 'SAVED_LOCAL', ?, ?, ?, ?, ?, ?, ?, ?)`,
    m.id,
    m.ownerId,
    m.name.trim(),
    m.startedAt,
    m.startedAt,
    Math.round(m.distanceKm * 1000),
    m.completion,
    m.note,
    m.timezone,
    m.now,
    m.now,
  );
}

export async function listSaved(db: MigrationDb, ownerId: string): Promise<SessionRow[]> {
  const rows = await db.getAllAsync<Raw>(
    `SELECT ${COLUMNS} FROM local_sessions WHERE owner_id = ? AND state = 'SAVED_LOCAL'
     ORDER BY started_at DESC, id DESC`,
    ownerId,
  );
  return rows.map(toRow);
}

export async function updateMeta(
  db: MigrationDb,
  ownerId: string,
  id: string,
  meta: { name: string; completion: Completion; note: string | null },
  now: string,
): Promise<void> {
  await db.runAsync(
    `UPDATE local_sessions SET name = ?, completion = ?, note = ?, updated_at = ?
     WHERE owner_id = ? AND id = ? AND state = 'SAVED_LOCAL'`,
    meta.name.trim(),
    meta.completion,
    meta.note,
    now,
    ownerId,
    id,
  );
}

/** Delete a saved journey (and its points). */
export async function deleteSaved(db: MigrationDb, ownerId: string, id: string): Promise<boolean> {
  let removed = false;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const found = await txn.getAllAsync<{ x: number }>(
      `SELECT 1 AS x FROM local_sessions WHERE owner_id = ? AND id = ? AND state = 'SAVED_LOCAL'`,
      ownerId,
      id,
    );
    if (found.length === 0) return;
    // Same transaction: the journey and the Sankalp credit it produced go together (one correction).
    await reverseJourneyCreditInTxn(txn, ownerId, id, new Date().toISOString());
    await txn.runAsync(
      `DELETE FROM local_sessions WHERE owner_id = ? AND id = ? AND state = 'SAVED_LOCAL'`,
      ownerId,
      id,
    );
    removed = true;
  });
  return removed;
}

export interface LifetimeStats {
  readonly savedCount: number;
  readonly completedCount: number;
  /** Estimated GPS distance only. */
  readonly gpsDistanceM: number;
  /** Self-recorded distance, kept SEPARATE from GPS. */
  readonly manualDistanceM: number;
}

/** YAT-09. Discarded and deleted journeys are gone from the table, so they are never counted. */
export async function lifetimeStats(db: MigrationDb, ownerId: string): Promise<LifetimeStats> {
  const rows = await db.getAllAsync<{
    c: number;
    done: number | null;
    gps: number | null;
    man: number | null;
  }>(
    `SELECT COUNT(*) AS c,
            SUM(CASE WHEN completion = 'completed' THEN 1 ELSE 0 END) AS done,
            SUM(CASE WHEN source = 'gps' THEN distance_m ELSE 0 END) AS gps,
            SUM(CASE WHEN source = 'manual' THEN manual_distance_m ELSE 0 END) AS man
     FROM local_sessions WHERE owner_id = ? AND state = 'SAVED_LOCAL'`,
    ownerId,
  );
  const r = rows[0];
  return {
    savedCount: r?.c ?? 0,
    completedCount: r?.done ?? 0,
    gpsDistanceM: r?.gps ?? 0,
    manualDistanceM: r?.man ?? 0,
  };
}

export async function countPoints(db: MigrationDb, sessionId: string): Promise<number> {
  const rows = await db.getAllAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM local_points WHERE session_id = ?',
    sessionId,
  );
  return rows[0]?.n ?? 0;
}
