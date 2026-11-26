import { classifyFailure } from '@mera-braj/api-client';
import type { BatchPayload } from './mappers.ts';
import type { OutboxItem, OutboxTransport, SendResult } from './outbox.ts';

/** The tiny slice of the Supabase client we use; lets tests inject a fake without the network. */
export interface CloudClient {
  from(table: string): {
    upsert(
      row: unknown,
      options: { onConflict: string; ignoreDuplicates: boolean },
    ): PromiseLike<CloudResponse>;
  };
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<CloudResponse>;
}

export interface CloudResponse {
  readonly error: { readonly code?: string; readonly message?: string } | null;
  readonly status: number;
}

const TABLE_BY_KIND = {
  consent_event: { table: 'consent_events', ignoreDuplicates: true },
  sankalp_definition: { table: 'sankalp_definitions', ignoreDuplicates: false },
  sankalp_event: { table: 'sankalp_events', ignoreDuplicates: true },
  yatra_session: { table: 'yatra_sessions', ignoreDuplicates: true },
} as const;

/**
 * Sends one outbox item. Every operation is idempotent server-side (primary-key upserts that ignore
 * duplicates, and `upload_yatra_batch` which acknowledges replays), so re-sending after a crash or an
 * ambiguous timeout is always safe.
 */
export function createCloudTransport(client: CloudClient): OutboxTransport {
  return {
    async send(item: OutboxItem): Promise<SendResult> {
      let response: CloudResponse;
      try {
        if (item.kind === 'yatra_batch') {
          const b = item.payload as BatchPayload;
          response = await client.rpc('upload_yatra_batch', {
            p_session_id: b.sessionId,
            p_batch_id: b.batchId,
            p_checksum: b.checksum,
            p_segments: b.segments,
            p_points: b.points,
          });
        } else {
          const target = TABLE_BY_KIND[item.kind];
          response = await client
            .from(target.table)
            .upsert(item.payload, { onConflict: 'id', ignoreDuplicates: target.ignoreDuplicates });
        }
      } catch {
        return { ok: false, failure: 'retry', code: 'NETWORK' };
      }
      if (!response.error) return { ok: true };
      const info = classifyFailure({
        // supabase-js reports status 0 for network-level failures.
        status: response.status === 0 ? undefined : response.status,
        code: response.error.code,
        message: response.error.message,
      });
      return { ok: false, failure: info.failure, code: info.code };
    },
  };
}
