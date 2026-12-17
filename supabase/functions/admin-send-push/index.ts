// Sends a drafted admin notification. Called from the admin console by a signed-in admin (owner or content manager).
//
// Deploy with verify_jwt ENABLED (the default). The function additionally checks the caller's admin role.
// POST { "id": "<draft id>", "confirm": "<audience size typed by the admin>" }
// Safeguards: role check, the draft must still be a draft (claimed atomically so a double click cannot send twice),
// the typed number must equal the audience, a 10 minute pause between sends, and the result is written to the audit trail.
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase to every function.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { json, serviceClient } from '../_shared/bhajan.ts';
import { EXPO_CHUNK, buildMessages, chunk, countTickets, deadTokens, type ExpoTicket } from '../_shared/push.ts';

const EXPO_URL = 'https://exp.host/--/api/v2/push/send';
const PAUSE_MS = 10 * 60 * 1000;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => { const r = json(status, body); for (const [k, v] of Object.entries(cors)) r.headers.set(k, v); return r; };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method not allowed' });
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.toLowerCase().startsWith('bearer ')) return reply(401, { error: 'sign in first' });

  const user = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: me, error: meErr } = await user.rpc('admin_me');
  if (meErr || !me || !['owner', 'content_manager'].includes((me as { role: string }).role)) return reply(403, { error: 'your role cannot send notifications' });
  const { data: who } = await user.auth.getUser();
  const actor = who.user?.id ?? null;

  let body: { id?: unknown; confirm?: unknown };
  try { body = await req.json(); } catch { return reply(400, { error: 'invalid JSON' }); }
  if (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.id)) return reply(400, { error: 'id is required' });

  const db = serviceClient();
  const { data: recent } = await db.from('admin_notifications').select('sent_at').in('status', ['sending', 'sent']).gte('sent_at', new Date(Date.now() - PAUSE_MS).toISOString()).limit(1);
  if (recent && recent.length > 0) return reply(429, { error: 'another notification was sent in the last 10 minutes; wait before sending again' });

  // Claim the draft: only one caller can move it from draft to sending.
  const { data: claimed } = await db.from('admin_notifications').update({ status: 'sending', sent_at: new Date().toISOString() }).eq('id', body.id).eq('status', 'draft').select('id,title,body,route,app_env,platform,audience_size').maybeSingle();
  if (!claimed) return reply(409, { error: 'this notification is not a draft any more' });

  let tokens: string[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from('push_tokens').select('token').order('id').range(from, from + 999);
    if (claimed.app_env) q = q.eq('app_env', claimed.app_env);
    if (claimed.platform) q = q.eq('platform', claimed.platform);
    const { data, error } = await q;
    if (error) { await db.from('admin_notifications').update({ status: 'failed', note: 'could not read tokens' }).eq('id', claimed.id); return reply(500, { error: 'could not read tokens' }); }
    tokens = tokens.concat((data ?? []).map((r: { token: string }) => r.token));
    if (!data || data.length < 1000) break;
  }
  if (String(body.confirm ?? '').trim() !== String(tokens.length)) {
    await db.from('admin_notifications').update({ status: 'draft', sent_at: null, audience_size: tokens.length }).eq('id', claimed.id);
    return reply(409, { error: `the audience is now ${tokens.length} devices; confirm that number to send` });
  }

  let sent = 0; let failed = 0; const dead: string[] = [];
  const request = { userIds: null, title: claimed.title as string, body: claimed.body as string, route: (claimed.route as string | null), appEnv: (claimed.app_env as 'dev' | 'staging' | 'production' | null) };
  for (const group of chunk(tokens, EXPO_CHUNK)) {
    try {
      const res = await fetch(EXPO_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(buildMessages(group, request)) });
      if (!res.ok) { failed += group.length; continue; }
      const tickets = ((await res.json()) as { data?: ExpoTicket[] }).data ?? [];
      const c = countTickets(tickets);
      sent += c.sent; failed += c.failed + Math.max(0, group.length - tickets.length); dead.push(...deadTokens(group, tickets));
    } catch { failed += group.length; }
  }
  let removed = 0;
  for (const group of chunk(dead, 200)) {
    await db.from('app_installs').update({ uninstalled_at: new Date().toISOString() }).in('push_token', group);
    const { error } = await db.from('push_tokens').delete().in('token', group);
    if (!error) removed += group.length;
  }
  await db.from('admin_notifications').update({ status: sent > 0 ? 'sent' : 'failed', audience_size: tokens.length, sent, failed, removed }).eq('id', claimed.id);
  await db.from('audit_logs').insert({ actor_id: actor, actor_role: (me as { role: string }).role, action: 'notification.send', entity_type: 'notification', entity_id: claimed.id, reason: 'sent from admin', metadata: { audience: tokens.length, sent, failed, removed } });
  return reply(200, { sent, failed, removed });
});
