// Tells a person that an admin has decided their My Seva organisation request (a push notification that opens My requests).
// Called from the admin console right after Approve / Reject, by a signed-in admin. Deploy with verify_jwt ENABLED (the default):
//   supabase functions deploy seva-review-notify
// POST { "applicationId": "<uuid>" }. Needs no extra secret. Push itself needs the setup in docs/PUSH_NOTIFICATIONS_SETUP.md.
// Safeguards: console role check, the request must be decided and the decision recent (see seva-review-push.ts).
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { json, serviceClient } from '../_shared/bhajan.ts';
import { EXPO_CHUNK, buildMessages, chunk, countTickets, deadTokens, type ExpoTicket } from '../_shared/push.ts';
import { canAnnounce, decisionOf, reviewMessage } from '../_shared/seva-review-push.ts';

const EXPO_URL = 'https://exp.host/--/api/v2/push/send';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (status: number, body: unknown) => { const r = json(status, body); for (const [k, v] of Object.entries(cors)) r.headers.set(k, v); return r; };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method not allowed' });
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.toLowerCase().startsWith('bearer ')) return reply(401, { error: 'sign in first' });

  const user = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: me, error: meErr } = await user.rpc('admin_me');
  if (meErr || !me || !['owner', 'content_manager', 'support'].includes((me as { role: string }).role)) return reply(403, { error: 'your role cannot review organisations' });

  let body: { applicationId?: unknown };
  try { body = await req.json(); } catch { return reply(400, { error: 'invalid JSON' }); }
  if (typeof body.applicationId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.applicationId)) return reply(400, { error: 'applicationId is required' });

  const db = serviceClient();
  const { data: app } = await db.from('seva_applications').select('user_id,status,reviewed_at').eq('id', body.applicationId).maybeSingle();
  const decision = decisionOf(app?.status);
  if (!app || !decision) return reply(409, { error: 'this request has not been decided' });
  if (!canAnnounce(app.reviewed_at as string | null, Date.now())) return reply(409, { error: 'this decision is too old to announce' });

  const { data: rows, error } = await db.from('push_tokens').select('token').eq('user_id', app.user_id as string);
  if (error) return reply(500, { error: 'could not read tokens' });
  const tokens = (rows ?? []).map((r: { token: string }) => r.token);
  if (tokens.length === 0) return reply(200, { sent: 0, failed: 0, removed: 0, note: 'the person has no phone registered for notifications' });

  const message = reviewMessage(app.user_id as string, decision);
  let sent = 0; let failed = 0; const dead: string[] = [];
  for (const group of chunk(tokens, EXPO_CHUNK)) {
    try {
      const res = await fetch(EXPO_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(buildMessages(group, message)) });
      if (!res.ok) { failed += group.length; continue; }
      const tickets = ((await res.json()) as { data?: ExpoTicket[] }).data ?? [];
      const c = countTickets(tickets);
      sent += c.sent; failed += c.failed + Math.max(0, group.length - tickets.length); dead.push(...deadTokens(group, tickets));
    } catch { failed += group.length; }
  }
  let removed = 0;
  for (const group of chunk(dead, 200)) {
    const { error: delErr } = await db.from('push_tokens').delete().in('token', group);
    if (!delErr) removed += group.length;
  }
  return reply(200, { sent, failed, removed });
});
