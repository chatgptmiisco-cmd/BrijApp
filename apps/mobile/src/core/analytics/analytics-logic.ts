/**
 * Feature analytics: pure rules. The event names and property keys here MUST match public.app_event_catalog (the server drops
 * anything else). Nothing here can carry a name, a phone number, text the person wrote, a location or a recording: properties are
 * numbers, booleans and short ids/labels only, and only the keys listed below are ever sent.
 */
export const EVENT_KEYS = {
  app_open: [],
  screen_view: ['screen'],
  onboarding_step: ['step', 'outcome'],
  signup: ['method'],
  yatra_start: [],
  yatra_complete: ['km'],
  place_view: ['place_id', 'town'],
  story_play: ['story_id'],
  story_complete: ['story_id', 'seconds', 'finished'],
  bhakti_play: ['composition_id'],
  bhakti_complete: ['composition_id', 'seconds', 'finished'],
  jaap_session: ['count', 'seconds'],
  bhajan_create: ['outcome'],
  sankalp_create: ['kind'],
  sankalp_complete: ['kind'],
  seva_org_view: ['org_id'],
  seva_contact: ['channel'],
  seva_report: ['reason'],
  passport_stamp: ['kind'],
  parivar_view: ['tab'],
  notification_open: ['notification_id'],
} as const satisfies Record<string, readonly string[]>;

export type EventName = keyof typeof EVENT_KEYS;
export type PropValue = string | number | boolean;
export type Props = Readonly<Record<string, PropValue | null | undefined>>;

export interface QueuedEvent {
  readonly id: string;
  readonly name: EventName;
  readonly at: string;
  readonly props?: Readonly<Record<string, PropValue>>;
}

export const MAX_BATCH = 50;
export const MAX_QUEUE = 200;
export const FLUSH_AFTER = 20;
export const FLUSH_EVERY_MS = 30_000;
export const SESSION_IDLE_MS = 30 * 60_000;

/** Keeps only the allowed keys, drops empty values, shortens text to the server limit, rounds numbers. */
export function cleanProps(name: EventName, props: Props | undefined): Record<string, PropValue> {
  const allowed: readonly string[] = EVENT_KEYS[name];
  const out: Record<string, PropValue> = {};
  for (const [k, v] of Object.entries(props ?? {})) {
    if (!allowed.includes(k) || v === null || v === undefined) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 64);
    else if (typeof v === 'number') {
      if (Number.isFinite(v)) out[k] = Math.round(Math.min(Math.max(v, 0), 1_000_000) * 100) / 100;
    } else out[k] = v;
  }
  return out;
}

/** '/shravan/[id]' style route pattern from router segments: no ids, no query, no route groups. */
export function screenFromSegments(segments: readonly string[]): string {
  const parts = segments.filter((s) => !(s.startsWith('(') && s.endsWith(')')));
  return parts.length === 0 ? '/' : `/${parts.join('/')}`.slice(0, 64);
}

/** A new session starts after 30 minutes without an event. */
export function sessionExpired(lastEventAt: number | null, now: number): boolean {
  return lastEventAt === null || now - lastEventAt > SESSION_IDLE_MS;
}

export function takeBatch<T>(queue: readonly T[]): { batch: T[]; rest: T[] } {
  return { batch: queue.slice(0, MAX_BATCH), rest: queue.slice(MAX_BATCH) };
}
