// Shared helpers for the Mera Bhajan Edge Functions. Credentials come from Supabase secrets only:
//   MODAL_TRIGGER_URL_OWN_VOICE / MODAL_TRIGGER_URL_AI_VOICE   the Modal web endpoint of each mode (start a job, return at once);
//                          a mode whose URL is not set simply cannot be dispatched (independent deployment)
//   MODAL_WORKER_SECRET    shared secret the Modal endpoint checks (header x-worker-secret)
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase to every function.
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

export const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const serviceClient = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

/** A client that acts AS the caller (their JWT), so auth.uid() and row-level security apply. */
export const userClient = (authorization: string): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });

export type Mode = 'own_voice' | 'ai_voice';
export const FLAG: Record<Mode, string> = { own_voice: 'bhajan.mode_a', ai_voice: 'bhajan.mode_b' };

/**
 * Asks Modal to start a job and returns immediately (the Modal endpoint only `spawn`s the work). The request is
 * NEVER held open for the generation. Returns the Modal call id, or null if dispatch failed; a job that was not
 * dispatched stays QUEUED and the sweep function dispatches it again, so a failure here loses nothing.
 */
export async function dispatch(svc: SupabaseClient, jobId: string, mode: Mode): Promise<string | null> {
  const url = Deno.env.get(mode === 'own_voice' ? 'MODAL_TRIGGER_URL_OWN_VOICE' : 'MODAL_TRIGGER_URL_AI_VOICE');
  const secret = Deno.env.get('MODAL_WORKER_SECRET');
  if (!url || !secret) return null;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-worker-secret': secret },
      body: JSON.stringify({ job_id: jobId, mode }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const body = await r.json().catch(() => ({}));
    const callId = typeof body.call_id === 'string' ? body.call_id : 'spawned';
    await svc.from('bhajan_jobs').update({ modal_call_id: callId, dispatched_at: new Date().toISOString() }).eq('id', jobId).eq('status', 'QUEUED');
    return callId;
  } catch {
    return null;
  }
}
