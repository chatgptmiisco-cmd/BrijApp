import { cleanProps, FLUSH_AFTER, MAX_QUEUE, sessionExpired, takeBatch, type EventName, type Props, type QueuedEvent } from './analytics-logic.ts';

export interface AnalyticsDeps {
  now(): number;
  uuid(): string;
  /** The person's "Anonymous usage statistics" choice. Nothing is queued or sent unless it is true. */
  consented(): boolean;
  /** Stored random id (the same one the heartbeat uses), created if missing. */
  installId(): Promise<string>;
  existingInstallId(): Promise<string | null>;
  platform(): 'android' | 'ios' | 'other';
  appEnv(): 'dev' | 'staging' | 'production';
  appVersion(): string;
  send(batch: { installId: string; sessionId: string; platform: 'android' | 'ios'; appVersion: string; appEnv: string; events: readonly QueuedEvent[] }): Promise<boolean>;
  forget(installId: string): Promise<boolean>;
}

/** Event queue with batching, a session id, and consent gating. A failed send keeps the events (up to the cap) for the next try. */
export function createAnalytics(deps: AnalyticsDeps) {
  let queue: QueuedEvent[] = [];
  let sessionId = deps.uuid();
  let lastEventAt: number | null = null;
  let sending: Promise<void> = Promise.resolve();

  function track(name: EventName, props?: Props): void {
    if (!deps.consented() || deps.platform() === 'other') return;
    const now = deps.now();
    if (sessionExpired(lastEventAt, now)) sessionId = deps.uuid();
    lastEventAt = now;
    const clean = cleanProps(name, props);
    queue.push({ id: deps.uuid(), name, at: new Date(now).toISOString(), ...(Object.keys(clean).length > 0 ? { props: clean } : {}) });
    if (queue.length > MAX_QUEUE) queue = queue.slice(queue.length - MAX_QUEUE);
    if (queue.length >= FLUSH_AFTER) void flush();
  }

  function flush(): Promise<void> {
    sending = sending.then(async () => {
      const platform = deps.platform();
      if (queue.length === 0 || !deps.consented() || platform === 'other') return;
      const { batch, rest } = takeBatch(queue);
      queue = rest;
      let ok = false;
      try {
        ok = await deps.send({ installId: await deps.installId(), sessionId, platform, appVersion: deps.appVersion(), appEnv: deps.appEnv(), events: batch });
      } catch {
        ok = false;
      }
      if (!ok) queue = [...batch, ...queue].slice(-MAX_QUEUE); // keep for the next try; ids make a repeat harmless
      else if (queue.length > 0) void flush();
    });
    return sending;
  }

  /** The choice was switched off: drop what is waiting and ask the server to forget this phone's events. */
  async function withdraw(): Promise<void> {
    queue = [];
    const id = await deps.existingInstallId();
    if (id) await deps.forget(id).catch(() => false);
  }

  return { track, flush, withdraw, pending: () => queue.length };
}
