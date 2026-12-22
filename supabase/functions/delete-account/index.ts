// Self-service account deletion (PRODUCT_SPEC "export/delete" in Profile; PRIV-T03, INT-13).
//
// Called by a signed-in person to permanently delete their OWN account. There is no "delete any
// account" mode and no master code: the only identity this function acts on is whoever the caller's
// own access token names.
//
// Deploy with verify_jwt ENABLED (the default): the platform rejects a request with no valid
// Supabase-signed JWT before this code runs at all. This function additionally resolves the caller's
// user id from that token (userClient) and never trusts a body-supplied id.
//
// Order: 1) resolve caller, 2) delete the person's private storage files (their paths would be lost
// once the DB rows cascade away, or in the avatar's case there is no row at all to read a path from),
// 3) write one append-only audit row, 4) delete the auth.users row.
// Every table that references auth.users does so with `on delete cascade` (profiles, consent_events,
// yatra_sessions/segments/points, sync_batches, sankalp_definitions/events, bhajans and its children,
// bhajan_quota_usage, bhajan_allowlist, push_tokens), so step 4 removes everything else in one
// transaction on Postgres's side. Admin-side financial/legal retention tables do not exist yet; when
// one is added it must be excluded from the cascade and isolated, per PRODUCT_SPEC's retention rule.
import { userClient, serviceClient, json } from '../_shared/bhajan.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) => {
  const r = json(status, body);
  for (const [k, v] of Object.entries(cors)) r.headers.set(k, v);
  return r;
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method not allowed' });

  const authorization = req.headers.get('authorization') ?? '';
  if (!authorization.toLowerCase().startsWith('bearer ')) return reply(401, { error: 'sign in first' });

  const caller = userClient(authorization);
  const { data: who, error: whoErr } = await caller.auth.getUser();
  const userId = who?.user?.id;
  if (whoErr || !userId) return reply(401, { error: 'sign in first' });

  const db = serviceClient();

  // 1. Collect this user's own file paths in the private 'bhajans' bucket before the rows cascade away.
  try {
    const [{ data: recs }, { data: outs }] = await Promise.all([
      db.from('bhajan_recordings').select('storage_path').eq('user_id', userId),
      db.from('bhajan_outputs').select('storage_path, vocal_stem_path, accompaniment_stem_path').eq('user_id', userId),
    ]);
    const paths = [
      ...((recs ?? []) as { storage_path: string }[]).map((r) => r.storage_path),
      ...((outs ?? []) as { storage_path: string; vocal_stem_path: string | null; accompaniment_stem_path: string | null }[])
        .flatMap((o) => [o.storage_path, o.vocal_stem_path, o.accompaniment_stem_path]),
    ].filter((p): p is string => !!p);
    if (paths.length > 0) await db.storage.from('bhajans').remove(paths);
  } catch {
    // Best effort: an orphaned private file is a cleanup gap, never a reason to keep the account.
  }

  // 1b. The profile photo lives at a fixed, predictable path (no table row to look it up from).
  try {
    await db.storage.from('avatars').remove([`${userId}/avatar.jpg`]);
  } catch {
    // Best effort, same as above: removing it is not missing if there never was one.
  }

  // 2. Append-only trail of the deletion itself (no FK to auth.users, so this row outlives the account).
  try {
    await db.from('audit_logs').insert({
      actor_id: userId,
      actor_role: 'self',
      action: 'account_deleted',
      entity_type: 'auth.users',
      entity_id: userId,
      reason: 'self-service deletion requested in app',
    });
  } catch {
    // Never block a deletion the person asked for just because the audit write failed.
  }

  // 3. The point of no return: removes the auth user and, by cascade, every row that references it.
  const { error: delErr } = await db.auth.admin.deleteUser(userId);
  if (delErr) return reply(500, { error: 'could not delete the account; try again' });

  return reply(200, { ok: true });
});
