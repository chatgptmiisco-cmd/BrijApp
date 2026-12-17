/**
 * App heartbeat: the rules that do not depend on the phone. A phone that has turned ON "Anonymous usage statistics" tells the
 * server it exists: when the app is opened, every few minutes while it stays open, and when it goes to the background.
 */
export type HeartbeatState = 'active' | 'background';

/** While the app is open it reports every 5 minutes; the server calls a phone "live" for 7 minutes after a report. */
export const ACTIVE_PING_MS = 5 * 60 * 1000;
/** The same state is not reported twice within this time (quick switching between apps must not flood the server). */
export const MIN_GAP_MS = 45 * 1000;
/** A change of state (opened / sent to the background) is reported after at least this long. */
export const STATE_CHANGE_GAP_MS = 2 * 1000;

export interface LastBeat {
  readonly at: number;
  readonly state: HeartbeatState;
}

export function shouldSend(last: LastBeat | null, now: number, state: HeartbeatState): boolean {
  if (!last) return true;
  const gap = now - last.at;
  if (gap < 0) return true; // the clock went backwards: do not stay silent
  return gap >= (last.state === state ? MIN_GAP_MS : STATE_CHANGE_GAP_MS);
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isInstallId = (value: unknown): value is string => typeof value === 'string' && UUID_V4.test(value);

const PUSH_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$/;

export interface HeartbeatPayload {
  readonly p_install_id: string;
  readonly p_platform: 'android' | 'ios';
  readonly p_app_env: 'dev' | 'staging' | 'production';
  readonly p_app_version: string;
  readonly p_os_version: string | null;
  readonly p_state: HeartbeatState;
  readonly p_push_token: string | null;
}

/** The only things ever sent. Nothing about the person: no user id, name, phone number, location or content. */
export function buildPayload(input: {
  installId: string;
  platform: 'android' | 'ios';
  appEnv: 'dev' | 'staging' | 'production';
  appVersion: string;
  osVersion: string | number | undefined;
  state: HeartbeatState;
  pushToken: string | null;
}): HeartbeatPayload {
  const os = input.osVersion === undefined ? '' : String(input.osVersion).slice(0, 32);
  return {
    p_install_id: input.installId,
    p_platform: input.platform,
    p_app_env: input.appEnv,
    p_app_version: input.appVersion.slice(0, 32) || '0',
    p_os_version: os || null,
    p_state: input.state,
    p_push_token: input.pushToken && PUSH_TOKEN.test(input.pushToken) ? input.pushToken : null,
  };
}
