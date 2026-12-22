// Recovery sweep for Mera Bhajan jobs. Run every 5 minutes (Supabase Cron or pg_cron + pg_net), calling with the
// header `x-sweep-secret: <BHAJAN_SWEEP_SECRET>` (a Supabase secret). It (1) re-queues or fails jobs whose worker
// stopped reporting for 30 minutes and (2) dispatches QUEUED jobs that were never started. Deploy with
// verify_jwt disabled; the shared secret is the only credential.
import { dispatch, json, serviceClient, type Mode } from '../_shared/bhajan.ts';

Deno.serve(async (req: Request) => {
  const secret = Deno.env.get('BHAJAN_SWEEP_SECRET');
  const given = req.headers.get('x-sweep-secret') ?? '';
  if (!secret || given.length !== secret.length || given !== secret) return json(401, { error: 'unauthorized' });
  const svc = serviceClient();
  const { data, error } = await svc.rpc('bhajan_worker_sweep');
  if (error) return json(500, { error: 'sweep_failed' });
  let dispatched = 0;
  for (const j of (data ?? []) as { job_id: string; job_mode: Mode }[]) {
    if (await dispatch(svc, j.job_id, j.job_mode)) dispatched += 1;
  }
  return json(200, { due: (data ?? []).length, dispatched });
});
