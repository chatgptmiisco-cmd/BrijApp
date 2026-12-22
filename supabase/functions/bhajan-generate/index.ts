// Creates a Mera Bhajan generation job and starts it on Modal WITHOUT waiting for it.
// Caller: the signed-in app, after uploading the recording to the private `bhajans` bucket at
//   <user_id>/<bhajan_id>/source.<ext>
// Steps: authenticate -> check the per-mode kill switch -> validate input and that the file really exists ->
// register bhajan + recording -> create_bhajan_job (ownership, consent, idempotency, daily quota, all in one
// SQL function) -> dispatch to Modal (fire and return). Deploy with verify_jwt enabled (the default).
import { dispatch, FLAG, json, serviceClient, userClient, type Mode } from '../_shared/bhajan.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FORMATS = new Set(['m4a', 'aac', 'mp3', 'wav']);

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const authorization = req.headers.get('Authorization');
  if (!authorization) return json(401, { error: 'not_signed_in' });
  const user = userClient(authorization);
  const { data: who, error: whoErr } = await user.auth.getUser();
  if (whoErr || !who.user) return json(401, { error: 'not_signed_in' });
  const uid = who.user.id;

  let b: Record<string, any>;
  try {
    b = await req.json();
  } catch {
    return json(400, { error: 'bad_json' });
  }
  const mode = b.mode as Mode;
  if (mode !== 'own_voice' && mode !== 'ai_voice') return json(400, { error: 'bad_mode' });
  if (!UUID.test(b.bhajanId ?? '')) return json(400, { error: 'bad_bhajan_id' });
  if (typeof b.idempotencyKey !== 'string' || b.idempotencyKey.length < 8 || b.idempotencyKey.length > 80) {
    return json(400, { error: 'bad_idempotency_key' });
  }
  const rec = b.recording ?? {};
  if (!FORMATS.has(rec.format) || !(rec.bytes > 0 && rec.bytes <= 41943040) || !(rec.durationMs >= 1000 && rec.durationMs <= 180000)) {
    return json(400, { error: 'bad_recording' });
  }
  // AI voice runs on free CPU at about 7x real time, so longer recordings are refused up front.
  if (mode === 'ai_voice' && rec.durationMs > 75000) return json(400, { error: 'too_long' });
  // The file must be in the caller's own folder for this bhajan.
  const expectedPrefix = `${uid}/${b.bhajanId}/`;
  if (typeof rec.path !== 'string' || !rec.path.startsWith(expectedPrefix) || rec.path.includes('..') || rec.path.length > 300) {
    return json(400, { error: 'bad_path' });
  }
  const title = typeof b.title === 'string' && b.title.trim() ? b.title.trim().slice(0, 120) : 'Bhajan';
  const params = typeof b.params === 'object' && b.params !== null ? b.params : {};
  if (JSON.stringify(params).length > 4000) return json(400, { error: 'params_too_large' });

  const svc = serviceClient();

  // Per-mode kill switch (the owner enables each mode separately).
  const { data: flag } = await svc.from('feature_flags').select('enabled').eq('key', FLAG[mode]).maybeSingle();
  if (!flag?.enabled) return json(403, { error: 'mode_disabled' });

  // The upload must actually exist; sizes and durations from the client are re-checked by the worker by decoding.
  const folder = rec.path.slice(0, rec.path.lastIndexOf('/'));
  const file = rec.path.slice(rec.path.lastIndexOf('/') + 1);
  const { data: listed } = await svc.storage.from('bhajans').list(folder, { search: file, limit: 1 });
  if (!listed?.some((o) => o.name === file)) return json(409, { error: 'upload_missing' });

  // Register bhajan + recording (service role: clients have no insert grant on these tables).
  const { error: bErr } = await svc.from('bhajans').upsert({ id: b.bhajanId, user_id: uid, title }, { onConflict: 'id', ignoreDuplicates: true });
  if (bErr) return json(500, { error: 'register_failed' });
  const { data: existingRec } = await svc.from('bhajan_recordings').select('id').eq('bhajan_id', b.bhajanId).eq('storage_path', rec.path).maybeSingle();
  if (!existingRec) {
    const { error: rErr } = await svc.from('bhajan_recordings').insert({
      id: crypto.randomUUID(), bhajan_id: b.bhajanId, user_id: uid, storage_path: rec.path,
      format: rec.format, bytes: rec.bytes, duration_ms: rec.durationMs,
    });
    if (rErr) return json(500, { error: 'register_failed' });
  }

  // Mode B sings confirmed lyrics: they are saved (versioned, ownership-checked) before the job exists.
  if (mode === 'ai_voice') {
    const body = typeof b.lyrics?.body === 'string' ? b.lyrics.body : '';
    if (!body.trim()) return json(400, { error: 'lyrics_required' });
    const { error: lErr } = await user.rpc('save_bhajan_lyrics', {
      p_bhajan: b.bhajanId, p_body: body, p_language: typeof b.lyrics?.language === 'string' ? b.lyrics.language : null,
    });
    if (lErr) return json(400, { error: 'lyrics_invalid' });
  }

  // Job creation as the CALLER: the SQL function checks ownership, consent, idempotency and the daily quota.
  const { data: jobId, error: jErr } = await user.rpc('create_bhajan_job', {
    p_bhajan: b.bhajanId, p_mode: mode, p_params: params, p_key: b.idempotencyKey,
  });
  if (jErr) {
    const code = (jErr as { code?: string }).code;
    if (code === '53400') return json(429, { error: 'daily_limit' });
    if (code === '42501') {
      return json(403, { error: String((jErr as { message?: string }).message ?? '').includes('not enabled') ? 'not_enabled' : 'consent_or_ownership' });
    }
    return json(500, { error: 'job_failed' });
  }

  // Start it and return. If Modal cannot be reached the job stays QUEUED and bhajan-sweep dispatches it.
  const callId = await dispatch(svc, jobId as string, mode);
  return json(202, { jobId, dispatched: callId !== null });
});
