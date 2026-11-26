import { backoffDelayMs } from '@mera-braj/api-client';
import type { SqlExecutor } from '../storage/migrations.ts';

/**
 * Durable outbox (Architecture §14.3, roadmap Phase 04).
 *
 * Guarantees:
 *  - Enqueue is idempotent per (owner, dedupKey) and the payload is frozen at enqueue time, so a
 *    retry resends identical bytes (stable batch ids/checksums for server-side idempotency).
 *  - Nothing is sent unless the caller says cloud backup is allowed for THIS owner right now.
 *  - Only the active owner's rows are ever read for sending; another owner's rows are untouched.
 *  - A crash mid-send loses nothing: a row stays PENDING until the server acknowledged it, and the
 *    server accepts replays idempotently.
 *  - Transient failures back off with jitter and stop after `maxAttempts`; failures that need a
 *    person (sign-in, consent, conflict, invalid) become ACTION_REQUIRED and are never retried
 *    automatically.
 *  - Rows that depend on each other share a group key; after one fails, later rows of the same
 *    group are skipped in that run so order is preserved.
 */

export type OutboxKind =
  'consent_event' | 'sankalp_definition' | 'sankalp_event' | 'yatra_session' | 'yatra_batch';

export type OutboxStatus = 'PENDING' | 'SENT' | 'ACTION_REQUIRED';

export interface OutboxItem {
  readonly id: string;
  readonly ownerId: string;
  readonly kind: OutboxKind;
  readonly entityId: string;
  readonly groupKey: string;
  readonly dedupKey: string;
  readonly payload: unknown;
  readonly attempts: number;
}

export type SendResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly failure: 'retry' | 'action'; readonly code: string };

export interface OutboxTransport {
  send(item: OutboxItem): Promise<SendResult>;
}

export interface EnqueueInput {
  readonly id: string;
  readonly ownerId: string;
  readonly kind: OutboxKind;
  readonly entityId: string;
  readonly groupKey: string;
  readonly dedupKey: string;
  readonly payload: unknown;
  readonly now: string;
}

interface Row {
  id: string;
  owner_id: string;
  kind: OutboxKind;
  entity_id: string;
  group_key: string;
  dedup_key: string;
  payload_json: string;
  attempts: number;
}

/** Returns true if a new row was queued, false if the same (owner, dedupKey) was already queued. */
export async function enqueue(db: SqlExecutor, input: EnqueueInput): Promise<boolean> {
  const json = JSON.stringify(input.payload);
  const before = await db.getAllAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM sync_outbox WHERE owner_id = ? AND dedup_key = ?',
    input.ownerId,
    input.dedupKey,
  );
  if ((before[0]?.n ?? 0) > 0) return false;
  await db.runAsync(
    `INSERT INTO sync_outbox
       (id, owner_id, kind, entity_id, group_key, dedup_key, payload_json, next_attempt_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.id,
    input.ownerId,
    input.kind,
    input.entityId,
    input.groupKey,
    input.dedupKey,
    json,
    input.now,
    input.now,
    input.now,
  );
  return true;
}

export interface DrainOptions {
  readonly ownerId: string;
  readonly now: Date;
  readonly transport: OutboxTransport;
  /** Current effective cloud-backup consent for `ownerId`. False means nothing is sent. */
  readonly backupAllowed: boolean;
  readonly limit?: number;
  readonly maxAttempts?: number;
  readonly random?: () => number;
}

export interface DrainResult {
  readonly skipped?: 'NO_CONSENT';
  readonly sent: number;
  readonly retryLater: number;
  readonly actionRequired: number;
}

export async function drain(db: SqlExecutor, options: DrainOptions): Promise<DrainResult> {
  if (!options.backupAllowed)
    return { skipped: 'NO_CONSENT', sent: 0, retryLater: 0, actionRequired: 0 };

  const { ownerId, now, transport, limit = 50, maxAttempts = 8, random } = options;
  const nowIso = now.toISOString();
  const due = await db.getAllAsync<Row>(
    `SELECT id, owner_id, kind, entity_id, group_key, dedup_key, payload_json, attempts
       FROM sync_outbox
      WHERE owner_id = ? AND status = 'PENDING' AND next_attempt_at <= ?
      ORDER BY rowid
      LIMIT ?`,
    ownerId,
    nowIso,
    limit,
  );

  const blockedGroups = new Set<string>();
  let sent = 0;
  let retryLater = 0;
  let actionRequired = 0;

  for (const row of due) {
    if (blockedGroups.has(row.group_key)) continue;
    const item: OutboxItem = {
      id: row.id,
      ownerId: row.owner_id,
      kind: row.kind,
      entityId: row.entity_id,
      groupKey: row.group_key,
      dedupKey: row.dedup_key,
      payload: JSON.parse(row.payload_json) as unknown,
      attempts: row.attempts,
    };

    let result: SendResult;
    try {
      result = await transport.send(item);
    } catch {
      result = { ok: false, failure: 'retry', code: 'NETWORK' };
    }

    if (result.ok) {
      await db.runAsync(
        `UPDATE sync_outbox SET status = 'SENT', last_error_code = NULL, updated_at = ? WHERE id = ?`,
        nowIso,
        row.id,
      );
      sent++;
      continue;
    }

    blockedGroups.add(row.group_key);
    const attempts = row.attempts + 1;
    if (result.failure === 'action' || attempts >= maxAttempts) {
      const code = result.failure === 'action' ? result.code : 'RETRIES_EXHAUSTED';
      await db.runAsync(
        `UPDATE sync_outbox SET status = 'ACTION_REQUIRED', attempts = ?, last_error_code = ?, updated_at = ? WHERE id = ?`,
        attempts,
        code,
        nowIso,
        row.id,
      );
      actionRequired++;
    } else {
      const delay = backoffDelayMs(attempts, random ? { random } : {});
      await db.runAsync(
        `UPDATE sync_outbox SET attempts = ?, last_error_code = ?, next_attempt_at = ?, updated_at = ? WHERE id = ?`,
        attempts,
        result.code,
        new Date(now.getTime() + delay).toISOString(),
        nowIso,
        row.id,
      );
      retryLater++;
    }
  }
  return { sent, retryLater, actionRequired };
}

/**
 * After the person fixes the cause (signs in again, grants consent), make the matching blocked rows
 * eligible again. Conflicts and invalid payloads are NOT requeued: they will never succeed unchanged.
 */
export async function requeueActionRequired(
  db: SqlExecutor,
  ownerId: string,
  codes: readonly ('AUTH_REQUIRED' | 'CONSENT_REQUIRED' | 'RETRIES_EXHAUSTED' | 'FORBIDDEN')[],
  now: string,
): Promise<void> {
  if (codes.length === 0) return;
  const marks = codes.map(() => '?').join(', ');
  await db.runAsync(
    `UPDATE sync_outbox
        SET status = 'PENDING', attempts = 0, next_attempt_at = ?, updated_at = ?
      WHERE owner_id = ? AND status = 'ACTION_REQUIRED' AND last_error_code IN (${marks})`,
    now,
    now,
    ownerId,
    ...codes,
  );
}

/** Backup withdrawn: drop everything not yet uploaded. Local records are untouched. */
export async function discardPending(db: SqlExecutor, ownerId: string): Promise<void> {
  await db.runAsync(`DELETE FROM sync_outbox WHERE owner_id = ? AND status <> 'SENT'`, ownerId);
}

export async function purgeSent(
  db: SqlExecutor,
  ownerId: string,
  olderThanIso: string,
): Promise<void> {
  await db.runAsync(
    `DELETE FROM sync_outbox WHERE owner_id = ? AND status = 'SENT' AND updated_at < ?`,
    ownerId,
    olderThanIso,
  );
}

export async function outboxCounts(
  db: SqlExecutor,
  ownerId: string,
): Promise<Record<OutboxStatus, number>> {
  const rows = await db.getAllAsync<{ status: OutboxStatus; n: number }>(
    'SELECT status, COUNT(*) AS n FROM sync_outbox WHERE owner_id = ? GROUP BY status',
    ownerId,
  );
  const out: Record<OutboxStatus, number> = { PENDING: 0, SENT: 0, ACTION_REQUIRED: 0 };
  for (const r of rows) out[r.status] = r.n;
  return out;
}
