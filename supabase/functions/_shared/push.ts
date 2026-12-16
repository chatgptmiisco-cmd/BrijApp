// Pure helpers for the send-push Edge Function (no Deno or network APIs here, so Node can test them).
// Rules from docs/PRODUCT_SPEC.md 10.2: no names, places, amounts or religious activity in the message by default;
// invalid tokens are deleted; delivery is best effort.

export const MAX_TITLE = 65;
export const MAX_BODY = 178;
export const MAX_USERS = 1000;
export const EXPO_CHUNK = 100; // the Expo push API accepts at most 100 messages per request

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** An in-app route only: a path made of lower-case words, digits, dashes and slashes (never a URL, never ".."). */
const ROUTE = /^\/[a-z0-9\-/]{0,120}$/;

export interface SendRequest {
  readonly userIds: readonly string[] | null; // null = everyone who has a token
  readonly title: string;
  readonly body: string;
  readonly route: string | null;
  readonly appEnv: 'dev' | 'staging' | 'production' | null;
}

export type Validation = { readonly ok: true; readonly value: SendRequest } | { readonly ok: false; readonly error: string };

export function isSafeRoute(route: unknown): route is string {
  return typeof route === 'string' && ROUTE.test(route) && !route.includes('//') && !route.includes('..');
}

export function validateSendRequest(input: unknown): Validation {
  if (typeof input !== 'object' || input === null) return { ok: false, error: 'body must be a JSON object' };
  const o = input as Record<string, unknown>;
  const title = typeof o.title === 'string' ? o.title.trim() : '';
  const body = typeof o.body === 'string' ? o.body.trim() : '';
  if (!title || title.length > MAX_TITLE) return { ok: false, error: `title is required (max ${MAX_TITLE} characters)` };
  if (!body || body.length > MAX_BODY) return { ok: false, error: `body is required (max ${MAX_BODY} characters)` };

  let userIds: string[] | null = null;
  if (o.userIds !== undefined) {
    if (!Array.isArray(o.userIds) || o.userIds.length === 0 || o.userIds.length > MAX_USERS || !o.userIds.every((u) => typeof u === 'string' && UUID.test(u))) {
      return { ok: false, error: `userIds must be 1 to ${MAX_USERS} user ids` };
    }
    userIds = [...new Set(o.userIds as string[])];
  } else if (o.everyone !== true) {
    return { ok: false, error: 'give userIds, or set everyone: true to send to every registered phone' };
  }

  let route: string | null = null;
  if (o.route !== undefined) {
    if (!isSafeRoute(o.route)) return { ok: false, error: 'route must be an in-app path such as /sankalp' };
    route = o.route;
  }
  let appEnv: SendRequest['appEnv'] = null;
  if (o.appEnv !== undefined) {
    if (o.appEnv !== 'dev' && o.appEnv !== 'staging' && o.appEnv !== 'production') return { ok: false, error: 'appEnv must be dev, staging or production' };
    appEnv = o.appEnv;
  }
  return { ok: true, value: { userIds, title, body, route, appEnv } };
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  channelId: 'default';
  priority: 'high';
  data: { route?: string };
}

export function buildMessages(tokens: readonly string[], req: SendRequest): ExpoMessage[] {
  return tokens.map((to) => ({
    to,
    title: req.title,
    body: req.body,
    sound: 'default' as const,
    channelId: 'default' as const,
    priority: 'high' as const,
    data: req.route ? { route: req.route } : {},
  }));
}

export interface ExpoTicket {
  readonly status?: string;
  readonly message?: string;
  readonly details?: { readonly error?: string };
}

/** Tickets come back in the same order as the messages. A DeviceNotRegistered ticket means the token is dead: delete it. */
export function deadTokens(tokens: readonly string[], tickets: readonly ExpoTicket[]): string[] {
  const dead: string[] = [];
  tickets.forEach((t, i) => {
    if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' && tokens[i]) dead.push(tokens[i]);
  });
  return dead;
}

export function countTickets(tickets: readonly ExpoTicket[]): { sent: number; failed: number } {
  const sent = tickets.filter((t) => t.status === 'ok').length;
  return { sent, failed: tickets.length - sent };
}

/** Constant-time string comparison for the shared secret. */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i += 1) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
