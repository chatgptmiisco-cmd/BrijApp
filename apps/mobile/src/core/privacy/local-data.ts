import type { MigrationDb, SqlExecutor } from '../storage/migrations.ts';

/**
 * The person's data on THIS phone: export a readable copy and delete it all (privacy controls,
 * PRIV-02 / INT-05 / YAT-12 local part). Pure SQL, tested on a real SQLite engine. Account
 * (cloud) deletion needs the backend and sign-in and is NOT part of this.
 *
 * Export contains the owner's own precise GPS points (it is their data); the screen warns before
 * sharing. Deletion is permanent and refused while a journey is still open, so a recording is never
 * cut off mid-walk and no open session is orphaned.
 */

export const EXPORT_SCHEMA_VERSION = 1;

export interface OwnerExport {
  readonly schemaVersion: number;
  readonly exportedAt: string;
  readonly app: 'mera-brij';
  readonly owner: { readonly id: string; readonly kind: string; readonly createdAt: string } | null;
  readonly consentEvents: readonly Record<string, unknown>[];
  readonly journeys: readonly Record<string, unknown>[];
  readonly journeySegments: readonly Record<string, unknown>[];
  readonly journeyPoints: readonly Record<string, unknown>[];
  /** Photo records only (file name, size, time). The image files are not embedded in this export. */
  readonly journeyPhotos: readonly Record<string, unknown>[];
  readonly listeningHistory: readonly Record<string, unknown>[];
  readonly donationNotes: readonly Record<string, unknown>[];
  readonly passportScans: readonly Record<string, unknown>[];
  readonly passportVisits: readonly Record<string, unknown>[];
  readonly sankalps: readonly Record<string, unknown>[];
  readonly sankalpEvents: readonly Record<string, unknown>[];
  /** Distance covered per day from the always-on location (no route is ever kept). */
  readonly presenceDaily: readonly Record<string, unknown>[];
  /** Set only when the points were left out to fit the system share sheet: how many were omitted. */
  readonly journeyPointsOmitted?: number;
}

export async function exportOwnerData(
  db: SqlExecutor,
  ownerId: string,
  nowIso: string,
): Promise<OwnerExport> {
  const all = (sql: string) => db.getAllAsync<Record<string, unknown>>(sql, ownerId);
  const owner = (
    await db.getAllAsync<{ id: string; kind: string; created_at: string }>(
      'SELECT id, kind, created_at FROM local_owners WHERE id = ?',
      ownerId,
    )
  )[0];
  return {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: nowIso,
    app: 'mera-brij',
    owner: owner ? { id: owner.id, kind: owner.kind, createdAt: owner.created_at } : null,
    consentEvents: await all(
      `SELECT id, purpose, action, notice_version, source, occurred_at
         FROM local_consent_events WHERE owner_id = ? ORDER BY occurred_at, id`,
    ),
    journeys: await all(
      `SELECT id, name, source, state, started_at, ended_at, distance_m, active_ms, manual_distance_m,
              accepted_count, degraded_count, rejected_count, uncertain, completion, note, timezone
         FROM local_sessions WHERE owner_id = ? ORDER BY started_at, id`,
    ),
    journeySegments: await all(
      `SELECT g.session_id, g.segment_no, g.break_reason, g.started_at
         FROM local_segments g JOIN local_sessions s ON s.id = g.session_id
        WHERE s.owner_id = ? ORDER BY g.session_id, g.segment_no`,
    ),
    journeyPoints: await all(
      `SELECT p.session_id, p.segment_no, p.seq, p.latitude, p.longitude, p.captured_at_ms, p.accuracy_m, p.quality
         FROM local_points p JOIN local_sessions s ON s.id = p.session_id
        WHERE s.owner_id = ? ORDER BY p.session_id, p.seq`,
    ),
    journeyPhotos: await all(
      `SELECT id, session_id, file_name, width, height, bytes, created_at
         FROM local_media WHERE owner_id = ? ORDER BY created_at, id`,
    ),
    listeningHistory: await all(
      `SELECT id, item_id, started_at, played_ms, completed, is_fixture
         FROM local_listens WHERE owner_id = ? ORDER BY started_at, id`,
    ),
    donationNotes: await all(
      `SELECT id, org_id, org_name, amount_paise, donated_on, note, created_at
         FROM local_donations WHERE owner_id = ? ORDER BY donated_on, id`,
    ),
    passportScans: await all(
      `SELECT id, place_code, scanned_at, status FROM local_qr_scans WHERE owner_id = ? ORDER BY scanned_at, id`,
    ),
    passportVisits: await all(
      `SELECT id, place_name, place_id, visited_on, note, evidence, created_at
         FROM local_visits WHERE owner_id = ? ORDER BY visited_on, id`,
    ),
    sankalps: await all(
      `SELECT id, title, kind, unit, target, cadence, timezone, start_date, end_date, status, is_jap, credit_source
         FROM sankalp_definitions WHERE owner_id = ? ORDER BY created_at, id`,
    ),
    sankalpEvents: await all(
      `SELECT id, goal_id, delta, local_date, timezone, occurred_at, provenance, correction_of, source_type, source_id
         FROM sankalp_events WHERE owner_id = ? ORDER BY occurred_at, id`,
    ),
    presenceDaily: await all(
      `SELECT local_date, distance_m FROM presence_daily WHERE owner_id = ? ORDER BY local_date`,
    ),
  };
}

export type DeleteResult = 'DELETED' | 'OPEN_JOURNEY';

const OPEN_STATES = ['PREPARING', 'RECORDING', 'PAUSED', 'INTERRUPTED', 'FINISHING'] as const;

/**
 * Permanently removes this owner and everything keyed to it (journeys, points, sankalps and their
 * events, consent history, queued sync items, merge records). Other owners and device settings
 * (theme, language) are untouched. Refused while a journey is open.
 */
export async function deleteOwnerData(db: MigrationDb, ownerId: string): Promise<DeleteResult> {
  let result: DeleteResult = 'DELETED';
  await db.withExclusiveTransactionAsync(async (txn) => {
    const marks = OPEN_STATES.map(() => '?').join(', ');
    const open = await txn.getAllAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM local_sessions WHERE owner_id = ? AND state IN (${marks})`,
      ownerId,
      ...OPEN_STATES,
    );
    if ((open[0]?.n ?? 0) > 0) {
      result = 'OPEN_JOURNEY';
      return;
    }
    await txn.runAsync(
      'DELETE FROM local_merge_journal WHERE from_owner_id = ? OR to_owner_id = ?',
      ownerId,
      ownerId,
    );
    // ON DELETE CASCADE removes journeys, segments, points, goals, events, consent and outbox rows.
    await txn.runAsync('DELETE FROM local_owners WHERE id = ?', ownerId);
  });
  return result;
}

/** Roughly what the Android share sheet can carry as text without failing. */
export const SHARE_TEXT_LIMIT = 600_000;

/**
 * The text to hand to the system share sheet. If the full export is too large for it, the raw GPS
 * points are left out and `journeyPointsOmitted` says how many, instead of failing silently or
 * truncating the file. (A full export with points needs a file-sharing module; see the tracker.)
 */
export function exportForSharing(data: OwnerExport): { text: string; pointsOmitted: number } {
  const full = JSON.stringify(data, null, 2);
  if (full.length <= SHARE_TEXT_LIMIT) return { text: full, pointsOmitted: 0 };
  const omitted = data.journeyPoints.length;
  const slim: OwnerExport = { ...data, journeyPoints: [], journeyPointsOmitted: omitted };
  return { text: JSON.stringify(slim, null, 2), pointsOmitted: omitted };
}
