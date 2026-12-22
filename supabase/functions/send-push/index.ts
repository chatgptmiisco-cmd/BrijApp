// Sends a push notification through the Expo push service (which delivers through Firebase Cloud Messaging on Android and
// APNs on iPhone). Called by the owner or a trusted backend job, never by the app.
//
// Secrets (set with `supabase secrets set`, never committed):
//   PUSH_SEND_SECRET    a long random string; the caller sends it in the header x-push-secret
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase to every function.
// Deploy with verify_jwt disabled (the caller is not a signed-in user; the secret is the credential).
//
// POST body (JSON):
//   { "userIds": ["<uuid>", ...]  OR  "everyone": true,
//     "title": "...", "body": "...", "route": "/sankalp" (optional in-app path), "appEnv": "production" (optional) }
// Keep titles and bodies generic: no names, places or religious activity (they show on the lock screen).
// Response: { sent, failed, removed }.
import { json, serviceClient } from '../_shared/bhajan.ts';
import {
  EXPO_CHUNK, buildMessages, chunk, countTickets, deadTokens, safeEqual, validateSendRequest, type ExpoTicket,
} from '../_shared/push.ts';

const EXPO_URL = 'https://exp.host/--/api/v2/push/send';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });
  const secret = Deno.env.get('PUSH_SEND_SECRET');
  if (!secret || secret.length < 24) return json(500, { error: 'push sending is not configured' });
  if (!safeEqual(req.headers.get('x-push-secret') ?? '', secret)) return json(401, { error: 'unauthorized' });

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json(400, { error: 'invalid JSON' });
  }
  const parsed = validateSendRequest(raw);
  if (!parsed.ok) return json(400, { error: parsed.error });
  const request = parsed.value;

  const db = serviceClient();
  let tokens: string[] = [];
  // Read the tokens in pages so a large audience is not cut off at the API's default row limit.
  for (let from = 0; ; from += 1000) {
    let q = db.from('push_tokens').select('token').order('id').range(from, from + 999);
    if (request.userIds) q = q.in('user_id', request.userIds as string[]);
    if (request.appEnv) q = q.eq('app_env', request.appEnv);
    const { data, error } = await q;
    if (error) return json(500, { error: 'could not read tokens' });
    tokens = tokens.concat((data ?? []).map((r: { token: string }) => r.token));
    if (!data || data.length < 1000) break;
  }
  if (tokens.length === 0) return json(200, { sent: 0, failed: 0, removed: 0 });

  let sent = 0;
  let failed = 0;
  const dead: string[] = [];
  for (const group of chunk(tokens, EXPO_CHUNK)) {
    try {
      const res = await fetch(EXPO_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(buildMessages(group, request)),
      });
      if (!res.ok) {
        failed += group.length;
        continue;
      }
      const tickets = ((await res.json()) as { data?: ExpoTicket[] }).data ?? [];
      const counted = countTickets(tickets);
      sent += counted.sent;
      failed += counted.failed + Math.max(0, group.length - tickets.length);
      dead.push(...deadTokens(group, tickets));
    } catch {
      failed += group.length;
    }
  }

  let removed = 0;
  for (const group of chunk(dead, 200)) {
    // A dead token means the app was uninstalled (or its data cleared): note it on the install record, if that phone sends heartbeats.
    // The next heartbeat from a returning phone clears the mark. Best effort: never fails the send.
    await db.from('app_installs').update({ uninstalled_at: new Date().toISOString() }).in('push_token', group);
    const { error } = await db.from('push_tokens').delete().in('token', group);
    if (!error) removed += group.length;
  }
  return json(200, { sent, failed, removed });
});
