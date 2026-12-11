/**
 * The phone's side of the Mera Bhajan backend contract. Every call goes to Supabase with the SIGNED-IN person's own
 * session (never a privileged key): Storage for the private upload and the finished song, the `bhajan-generate` Edge
 * Function to start a job, RPCs/tables (row-level security) to read, cancel and follow it, Realtime for live status.
 * Nothing here touches Modal: the server dispatches the worker. The interface lets tests run the whole flow with a fake.
 */
import { createLogger } from '@/core/telemetry/logger';
import { getSupabase } from '@/core/sync/supabase-client';
import { envResult } from '@/core/config/env';
import { parseServerStatus } from './bhajan-jobs';
import {
  CloudError, type BhajanCloud, type ConsentRecord, type GenerateRequest, type HttpPut, type ServerJob, type ServerOutput,
} from './bhajan-cloud-types';

export { CloudError };
export type { BhajanCloud, ConsentRecord, GenerateRequest, HttpPut, ServerJob, ServerOutput };

const log = createLogger('bhajan-cloud');

/** XMLHttpRequest PUT: the only way React Native reports real upload progress. */
export const xhrPut: HttpPut = (url, headers, body, onProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(Math.min(1, e.loaded / e.total));
    };
    xhr.onload = () => resolve(xhr.status);
    xhr.onerror = () => reject(new CloudError('network'));
    xhr.ontimeout = () => reject(new CloudError('network'));
    xhr.timeout = 120_000;
    xhr.send(body);
  });

const toJob = (r: { id: string; status: string; error_category?: string | null }): ServerJob => ({
  id: r.id, status: parseServerStatus(r.status), errorCategory: r.error_category ?? null,
});

/** Maps whatever the Edge Function returned into a short code (never raw server text). */
export async function codeFromFunctionError(error: unknown): Promise<string> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (ctx && typeof (ctx as Response).json === 'function') {
    try {
      const body = (await (ctx as Response).clone().json()) as { error?: unknown };
      if (typeof body.error === 'string' && /^[a-z_]{3,40}$/.test(body.error)) return body.error;
    } catch {
      // fall through
    }
    const status = (ctx as Response).status;
    if (status === 401) return 'not_signed_in';
    if (status === 429) return 'daily_limit';
  }
  return (error as { name?: string } | null)?.name === 'FunctionsFetchError' ? 'network' : 'other';
}

export function createBhajanCloud(put: HttpPut = xhrPut): BhajanCloud {
  const client = () => {
    const c = getSupabase();
    if (!c) throw new CloudError('network');
    return c;
  };
  return {
    async userId() {
      const c = getSupabase();
      if (!c) return null;
      const { data } = await c.auth.getSession();
      return data.session?.user.id ?? null;
    },
    async isAllowed() {
      try {
        const { data, error } = await client().rpc('bhajan_allowed');
        return error ? undefined : data === true;
      } catch {
        return undefined;
      }
    },
    async recordConsent(userId, c) {
      const { error } = await client().from('consent_events').upsert(
        { id: c.id, user_id: userId, purpose: c.purpose, action: c.action, notice_version: c.noticeVersion, source: c.source, occurred_at: c.occurredAt },
        { onConflict: 'id', ignoreDuplicates: true },
      );
      if (error) throw new CloudError(error.code === '42501' ? 'consent' : 'network');
    },
    async upload(path, bytes, contentType, onProgress) {
      if (!envResult.ok || !envResult.env.supabasePublishableKey) throw new CloudError('network');
      const bucket = client().storage.from('bhajans');
      // A retry (or a request that failed after the file arrived) uploads to the same path. The bucket lets a person
      // insert and delete their own files but not overwrite them, so the old copy is removed first. Nothing to remove
      // is the normal first-time case and is not an error.
      await bucket.remove([path]).catch(() => undefined);
      const { data, error } = await bucket.createSignedUploadUrl(path);
      if (error || !data) throw new CloudError('upload_failed');
      const key = envResult.env.supabasePublishableKey;
      const status = await put(
        data.signedUrl,
        { 'content-type': contentType, apikey: key, authorization: `Bearer ${key}` },
        bytes,
        onProgress,
      );
      if (status < 200 || status >= 300) throw new CloudError('upload_failed');
      onProgress(1);
    },
    async generate(req) {
      const { data, error } = await client().functions.invoke('bhajan-generate', { body: req });
      if (error) throw new CloudError(await codeFromFunctionError(error));
      const d = data as { jobId?: unknown; dispatched?: unknown } | null;
      if (!d || typeof d.jobId !== 'string') throw new CloudError('other');
      return { jobId: d.jobId, dispatched: d.dispatched === true };
    },
    async fetchJob(jobId) {
      const { data, error } = await client().from('bhajan_jobs').select('id, status, error_category').eq('id', jobId).maybeSingle();
      if (error) throw new CloudError('network');
      return data ? toJob(data as { id: string; status: string; error_category: string | null }) : null;
    },
    async fetchOutput(jobId) {
      const { data, error } = await client().from('bhajan_outputs').select('storage_path, duration_ms, is_ai_generated').eq('job_id', jobId).maybeSingle();
      if (error) throw new CloudError('network');
      const r = data as { storage_path: string; duration_ms: number; is_ai_generated: boolean } | null;
      return r ? { storagePath: r.storage_path, durationMs: r.duration_ms, isAi: r.is_ai_generated } : null;
    },
    async signedUrl(path, seconds) {
      const { data, error } = await client().storage.from('bhajans').createSignedUrl(path, seconds);
      if (error || !data) throw new CloudError('network');
      return data.signedUrl;
    },
    async cancel(jobId) {
      const { data, error } = await client().rpc('bhajan_cancel_job', { p_job: jobId });
      if (error) throw new CloudError('network');
      return typeof data === 'string' ? data : null;
    },
    subscribe(jobId, onJob) {
      const c = getSupabase();
      if (!c) return () => undefined;
      const channel = c
        .channel(`bhajan-job-${jobId}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bhajan_jobs', filter: `id=eq.${jobId}` }, (p) => {
          const row = p.new as { id?: string; status?: string; error_category?: string | null };
          if (row.id && row.status) onJob(toJob({ id: row.id, status: row.status, error_category: row.error_category }));
        })
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') log.warn('realtime unavailable; polling continues');
        });
      return () => {
        void c.removeChannel(channel);
      };
    },
  };
}
