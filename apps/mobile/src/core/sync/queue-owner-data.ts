import {
  buildBatches,
  consentToServer,
  sankalpDefinitionToServer,
  sankalpEventToServer,
  sessionToServer,
  type LocalConsentRow,
  type LocalPointRow,
  type LocalSankalpDefinitionRow,
  type LocalSankalpEventRow,
  type LocalSegmentRow,
  type LocalSessionRow,
} from './mappers.ts';
import { enqueue } from './outbox.ts';
import type { SqlExecutor } from '../storage/migrations.ts';

/**
 * Queues everything the signed-in person has on this phone that is not queued yet: consent choices,
 * sankalps and their events, and every SAVED journey (the journey row, then its points in batches).
 * Safe to run as often as wanted: every item has a stable dedup key, a journey's point batches are
 * built only the first time the journey is queued (so their ids stay stable for server-side replays),
 * and an open, half-recorded journey is never queued.
 *
 * Order matters and is fixed: consent first (the server checks it for everything after), then
 * sankalps, then journeys.
 */
export interface QueueResult {
  readonly queued: number;
}

export async function queueOwnerData(
  db: SqlExecutor,
  input: { ownerId: string; userId: string; now: string; newId: () => string },
): Promise<QueueResult> {
  const { ownerId, userId, now, newId } = input;
  const known = new Set(
    (
      await db.getAllAsync<{ dedup_key: string }>('SELECT dedup_key FROM sync_outbox WHERE owner_id = ?', ownerId)
    ).map((r) => r.dedup_key),
  );
  let queued = 0;
  const add = async (
    kind: Parameters<typeof enqueue>[1]['kind'],
    entityId: string,
    groupKey: string,
    dedupKey: string,
    payload: unknown,
  ): Promise<boolean> => {
    if (known.has(dedupKey)) return false;
    const added = await enqueue(db, { id: newId(), ownerId, kind, entityId, groupKey, dedupKey, payload, now });
    known.add(dedupKey);
    if (added) queued += 1;
    return added;
  };

  const consents = await db.getAllAsync<LocalConsentRow>(
    `SELECT id, purpose, action, notice_version, source, occurred_at
       FROM local_consent_events WHERE owner_id = ? ORDER BY occurred_at, id`,
    ownerId,
  );
  for (const c of consents) await add('consent_event', c.id, 'consent', `consent:${c.id}`, consentToServer(userId, c));

  const goals = await db.getAllAsync<LocalSankalpDefinitionRow>(
    `SELECT id, title, kind, unit, target, cadence, timezone, start_date, end_date, status, is_jap, version
       FROM sankalp_definitions WHERE owner_id = ? ORDER BY created_at, id`,
    ownerId,
  );
  for (const g of goals) {
    await add('sankalp_definition', g.id, `sankalp:${g.id}`, `sankalp_def:${g.id}:${g.version}`, sankalpDefinitionToServer(userId, g));
  }
  const events = await db.getAllAsync<LocalSankalpEventRow>(
    `SELECT id, goal_id, delta, local_date, timezone, occurred_at, provenance, correction_of, source_type, source_id
       FROM sankalp_events WHERE owner_id = ? ORDER BY occurred_at, id`,
    ownerId,
  );
  for (const e of events) {
    await add('sankalp_event', e.id, `sankalp:${e.goal_id}`, `sankalp_event:${e.id}`, sankalpEventToServer(userId, e));
  }

  const sessions = await db.getAllAsync<LocalSessionRow>(
    `SELECT id, name, source, state, started_at, ended_at, distance_m, active_ms, manual_distance_m,
            accepted_count, degraded_count, rejected_count, uncertain, completion, config_version, note, timezone
       FROM local_sessions WHERE owner_id = ? AND state = 'SAVED_LOCAL' ORDER BY started_at, id`,
    ownerId,
  );
  for (const s of sessions) {
    if (known.has(`session:${s.id}`)) continue;
    const group = `session:${s.id}`;
    const added = await add('yatra_session', s.id, group, `session:${s.id}`, sessionToServer(userId, s));
    if (!added || s.source !== 'gps') continue;
    const segments = await db.getAllAsync<LocalSegmentRow>(
      'SELECT segment_no, break_reason, started_at FROM local_segments WHERE session_id = ? ORDER BY segment_no',
      s.id,
    );
    const points = await db.getAllAsync<LocalPointRow>(
      `SELECT id, segment_no, seq, latitude, longitude, captured_at_ms, accuracy_m, quality
         FROM local_points WHERE session_id = ? ORDER BY seq`,
      s.id,
    );
    const batches = buildBatches(s.id, segments, points, newId);
    for (let i = 0; i < batches.length; i += 1) {
      await add('yatra_batch', s.id, group, `batch:${s.id}:${i}`, batches[i]);
    }
  }
  return { queued };
}
