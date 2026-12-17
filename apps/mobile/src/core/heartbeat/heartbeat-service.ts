/**
 * The heartbeat sender. It only sends while enabled (the person's "Anonymous usage statistics" choice, decided by the caller).
 * Turning it off asks the server to forget this phone and drops the local random id, so a later opt-in starts a fresh, unlinked id.
 * Everything that touches the phone or the network is a parameter so this can be tested.
 */
import { buildPayload, shouldSend, type HeartbeatPayload, type HeartbeatState, type LastBeat } from './heartbeat-logic.ts';

export interface HeartbeatDeps {
  now(): number;
  /** The stored random id, created on first use. */
  installId(): Promise<string>;
  /** The stored id if there is one; never creates one (a phone that never opted in must not get an id). */
  existingInstallId(): Promise<string | null>;
  clearInstallId(): Promise<void>;
  platform(): 'android' | 'ios' | 'other';
  appEnv(): 'dev' | 'staging' | 'production';
  appVersion(): string;
  osVersion(): string | number | undefined;
  pushToken(): Promise<string | null>;
  send(payload: HeartbeatPayload): Promise<boolean>;
  forget(installId: string): Promise<boolean>;
}

export function createHeartbeat(deps: HeartbeatDeps) {
  let enabled = false;
  let last: LastBeat | null = null;
  let inFlight: Promise<void> = Promise.resolve();

  async function send(state: HeartbeatState): Promise<void> {
    const platform = deps.platform();
    if (!enabled || platform === 'other') return;
    const now = deps.now();
    if (!shouldSend(last, now, state)) return;
    last = { at: now, state }; // claimed first, so two quick triggers send once
    try {
      const payload = buildPayload({
        installId: await deps.installId(),
        platform,
        appEnv: deps.appEnv(),
        appVersion: deps.appVersion(),
        osVersion: deps.osVersion(),
        state,
        pushToken: await deps.pushToken().catch(() => null),
      });
      if (!enabled) return; // turned off while the id was being read
      if (!(await deps.send(payload))) last = null; // offline or refused: the next trigger tries again
    } catch {
      last = null;
    }
  }

  return {
    /** Start sending (the person has said yes). */
    enable(): void {
      enabled = true;
    },
    /** Stop sending without forgetting (the app is just being paused or the screen unmounted). */
    pause(): void {
      enabled = false;
    },
    /** Report one heartbeat. Never throws. Beats are sent one at a time. */
    beat(state: HeartbeatState): Promise<void> {
      inFlight = inFlight.then(() => send(state));
      return inFlight;
    },
    /** The person has not said yes (or took it back): stop, delete this phone from the server, drop the local id. Never throws. */
    async forgetIfAny(): Promise<void> {
      enabled = false;
      last = null;
      try {
        await inFlight;
        const id = await deps.existingInstallId();
        if (!id) return;
        if (await deps.forget(id)) await deps.clearInstallId();
        // if the server could not be reached the id is kept, and the next start tries again
      } catch {
        /* try again at the next start */
      }
    },
  } as const;
}
