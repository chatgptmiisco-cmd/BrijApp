import { checksumOf } from '../storage/migrations.ts';

/**
 * Pure mappers from local SQLite rows to the cloud row shapes (supabase/migrations). No I/O, no
 * clocks, no randomness: ids that must be stable across retries (batch ids) are passed in and stored
 * in the outbox payload at enqueue time.
 */

export const MAX_BATCH_POINTS = 200;

export interface LocalConsentRow {
  id: string;
  purpose: string;
  action: string;
  notice_version: string;
  source: string;
  occurred_at: string;
}

export function consentToServer(userId: string, r: LocalConsentRow) {
  return {
    id: r.id,
    user_id: userId,
    purpose: r.purpose,
    action: r.action,
    notice_version: r.notice_version,
    source: r.source,
    occurred_at: r.occurred_at,
  };
}

export interface LocalSankalpDefinitionRow {
  id: string;
  title: string;
  kind: string;
  unit: string;
  target: number;
  cadence: string;
  timezone: string;
  start_date: string;
  end_date: string | null;
  status: string;
  is_jap: number;
  version: number;
}

export function sankalpDefinitionToServer(userId: string, r: LocalSankalpDefinitionRow) {
  return {
    id: r.id,
    user_id: userId,
    title: r.title,
    kind: r.kind,
    unit: r.unit,
    target: r.target,
    cadence: r.cadence,
    timezone: r.timezone,
    start_date: r.start_date,
    end_date: r.end_date,
    status: r.status,
    is_jap: r.is_jap === 1,
    version: r.version,
  };
}

export interface LocalSankalpEventRow {
  id: string;
  goal_id: string;
  delta: number;
  local_date: string;
  timezone: string;
  occurred_at: string;
  provenance: string;
  correction_of: string | null;
  source_type: string | null;
  source_id: string | null;
}

export function sankalpEventToServer(userId: string, r: LocalSankalpEventRow) {
  return {
    id: r.id,
    goal_id: r.goal_id,
    user_id: userId,
    delta: r.delta,
    local_date: r.local_date,
    timezone: r.timezone,
    occurred_at: r.occurred_at,
    provenance: r.provenance,
    correction_of: r.correction_of,
    source_type: r.source_type,
    source_id: r.source_id,
  };
}

export interface LocalSessionRow {
  id: string;
  name: string;
  source: 'gps' | 'manual';
  state: string;
  started_at: string;
  ended_at: string | null;
  distance_m: number;
  active_ms: number;
  manual_distance_m: number | null;
  accepted_count: number;
  degraded_count: number;
  rejected_count: number;
  uncertain: number;
  completion: string | null;
  config_version: number;
  note: string | null;
  timezone: string;
}

/** Only a SAVED journey may be backed up. Open journeys are never uploaded half-recorded. */
export function sessionToServer(userId: string, r: LocalSessionRow) {
  if (r.state !== 'SAVED_LOCAL') {
    throw new Error('Only a saved journey can be queued for backup');
  }
  return {
    id: r.id,
    user_id: userId,
    name: r.name,
    source: r.source,
    started_at: r.started_at,
    ended_at: r.ended_at,
    distance_m: r.distance_m,
    active_ms: r.active_ms,
    manual_distance_m: r.manual_distance_m,
    accepted_count: r.accepted_count,
    degraded_count: r.degraded_count,
    rejected_count: r.rejected_count,
    uncertain: r.uncertain === 1,
    completion: r.completion,
    algorithm_version: r.config_version,
    timezone: r.timezone,
    note: r.note,
    // A saved local journey is final; finalization time is its end (or start for a manual entry).
    finalized_at: r.ended_at ?? r.started_at,
  };
}

export interface LocalSegmentRow {
  segment_no: number;
  break_reason: string;
  started_at: string;
}

export interface LocalPointRow {
  id: string;
  segment_no: number;
  seq: number;
  latitude: number;
  longitude: number;
  captured_at_ms: number;
  accuracy_m: number;
  quality: string;
}

export interface BatchPayload {
  readonly sessionId: string;
  readonly batchId: string;
  readonly checksum: string;
  readonly segments: readonly {
    segmentNo: number;
    breakReason: string;
    startedAt: string;
  }[];
  readonly points: readonly {
    id: string;
    segmentNo: number;
    sequence: number;
    capturedAt: string;
    latitude: number;
    longitude: number;
    accuracyM: number;
    quality: string;
  }[];
}

/**
 * Splits a journey's points into batches of at most MAX_BATCH_POINTS, ordered by sequence.
 * `newBatchId` supplies a fresh UUID per batch; the result is persisted in the outbox so retries
 * reuse the same ids and checksums. Segments are attached to the first batch that needs them.
 */
export function buildBatches(
  sessionId: string,
  segments: readonly LocalSegmentRow[],
  points: readonly LocalPointRow[],
  newBatchId: () => string,
): BatchPayload[] {
  const ordered = [...points].sort((a, b) => a.seq - b.seq);
  const sentSegments = new Set<number>();
  const batches: BatchPayload[] = [];
  for (let i = 0; i < ordered.length; i += MAX_BATCH_POINTS) {
    const slice = ordered.slice(i, i + MAX_BATCH_POINTS);
    const needed = new Set(slice.map((p) => p.segment_no));
    const segs = segments
      .filter((s) => needed.has(s.segment_no) && !sentSegments.has(s.segment_no))
      .map((s) => ({
        segmentNo: s.segment_no,
        breakReason: s.break_reason,
        startedAt: s.started_at,
      }));
    segs.forEach((s) => sentSegments.add(s.segmentNo));
    const mapped = slice.map((p) => ({
      id: p.id,
      segmentNo: p.segment_no,
      sequence: p.seq,
      capturedAt: new Date(p.captured_at_ms).toISOString(),
      latitude: p.latitude,
      longitude: p.longitude,
      accuracyM: p.accuracy_m,
      quality: p.quality,
    }));
    batches.push({
      sessionId,
      batchId: newBatchId(),
      checksum: batchChecksum(sessionId, segs, mapped),
      segments: segs,
      points: mapped,
    });
  }
  return batches;
}

export function batchChecksum(
  sessionId: string,
  segments: BatchPayload['segments'],
  points: BatchPayload['points'],
): string {
  const body =
    `${sessionId}|` +
    segments.map((s) => `${s.segmentNo}:${s.breakReason}:${s.startedAt}`).join(',') +
    '|' +
    points
      .map(
        (p) => `${p.id}:${p.sequence}:${p.segmentNo}:${p.capturedAt}:${p.latitude}:${p.longitude}`,
      )
      .join(',');
  return checksumOf(body);
}
