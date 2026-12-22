/**
 * Push notifications on this phone (Expo push service: Firebase Cloud Messaging on Android, APNs on iPhone).
 *
 * The OS permission is requested ONCE, right after the person logs in or signs up (so they can hear back about things like an
 * organisation request), and whenever they turn notifications on in Settings; never at start-up for a guest and never in the
 * background. If they say no, or already chose in Settings, the app does not ask again by itself. The phone's token is then saved to the person's account (public.push_tokens) so the server can
 * reach it; turning off or logging out removes it. A guest (no account) cannot receive push. Authoritative information always
 * stays visible in the app: push is best effort.
 *
 * `createPushApi` takes everything that touches the phone or the network as a parameter so it can be tested.
 */
import type { PushEnableResult, PushState } from './push-logic';

export interface NotificationsLike {
  getPermissionsAsync(): Promise<{ granted: boolean; canAskAgain?: boolean }>;
  requestPermissionsAsync(): Promise<{ granted: boolean }>;
  getExpoPushTokenAsync(options: { projectId: string }): Promise<{ data: string }>;
  setNotificationChannelAsync(id: string, channel: { name: string; importance: number }): Promise<unknown>;
}

export interface RpcClientLike {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ error: { message?: string } | null }>;
}

export interface PushDeps {
  notifications(): NotificationsLike | null;
  /** Android importance DEFAULT (3) is used for the channel; passed in so tests need no native module. */
  projectId(): string | undefined;
  isRealDevice(): boolean;
  platform(): 'android' | 'ios' | 'other';
  appEnv(): 'dev' | 'staging' | 'production';
  /** A client signed in as `ownerId`, or null (signed out, no network config). */
  clientFor(ownerId: string): Promise<RpcClientLike | null>;
  prefs: {
    isEnabled(ownerId: string): Promise<boolean>;
    setEnabled(ownerId: string, on: boolean): Promise<void>;
    getToken(ownerId: string): Promise<string | null>;
    setToken(ownerId: string, token: string | null): Promise<void>;
    hasChoice(ownerId: string): Promise<boolean>;
    wasAsked(ownerId: string): Promise<boolean>;
    markAsked(ownerId: string): Promise<void>;
  };
}

export const ANDROID_CHANNEL = 'default';
const IMPORTANCE_DEFAULT = 3;
const REVOKE_TIMEOUT_MS = 4000;

export function createPushApi(deps: PushDeps) {
  /** The phone's push token, or a reason it cannot have one. Asks the OS only when `askPermission`. */
  async function getToken(askPermission: boolean): Promise<{ token: string } | { reason: 'denied' | 'unavailable' }> {
    const N = deps.notifications();
    const platform = deps.platform();
    const projectId = deps.projectId();
    if (!N || !projectId || !deps.isRealDevice() || platform === 'other') return { reason: 'unavailable' };
    try {
      let permission = await N.getPermissionsAsync();
      if (!permission.granted && askPermission && permission.canAskAgain !== false) {
        permission = await N.requestPermissionsAsync();
      }
      if (!permission.granted) return { reason: 'denied' };
      if (platform === 'android') {
        await N.setNotificationChannelAsync(ANDROID_CHANNEL, { name: 'Mera Brij', importance: IMPORTANCE_DEFAULT });
      }
      const { data } = await N.getExpoPushTokenAsync({ projectId });
      return /^Expo(nent)?PushToken\[.+\]$/.test(data) ? { token: data } : { reason: 'unavailable' };
    } catch {
      // No Firebase/APNs credentials in this build, no Google Play services, or no network for the token request.
      return { reason: 'unavailable' };
    }
  }

  async function register(ownerId: string, token: string): Promise<boolean> {
    const client = await deps.clientFor(ownerId);
    if (!client) return false;
    try {
      const { error } = await client.rpc('register_push_token', { p_token: token, p_platform: deps.platform(), p_app_env: deps.appEnv() });
      if (error) return false;
      await deps.prefs.setToken(ownerId, token);
      return true;
    } catch {
      return false;
    }
  }

  async function revoke(ownerId: string): Promise<void> {
    const token = await deps.prefs.getToken(ownerId);
    if (!token) return;
    const client = await deps.clientFor(ownerId);
    if (!client) return;
    try {
      const { error } = await client.rpc('revoke_push_token', { p_token: token });
      if (!error) await deps.prefs.setToken(ownerId, null);
    } catch {
      /* the server also drops a token the push service reports as dead */
    }
  }

  /** Turn on: OS permission, token, save to the account. Nothing is saved as "on" unless every step worked. */
  async function enable(ownerId: string, signedIn: boolean): Promise<PushEnableResult> {
    if (!signedIn) return 'signed-out';
    const got = await getToken(true);
    if ('reason' in got) return got.reason;
    if (!(await register(ownerId, got.token))) return 'network';
    await deps.prefs.setEnabled(ownerId, true);
    return 'ok';
  }

  return {
    /** What Settings shows. `signed-in` is false for a guest. */
    async state(ownerId: string | null, signedIn: boolean): Promise<PushState> {
      if (!ownerId || !signedIn) return 'signed-out';
      const N = deps.notifications();
      if (!N || !deps.projectId() || !deps.isRealDevice() || deps.platform() === 'other') return 'unavailable';
      const enabled = await deps.prefs.isEnabled(ownerId);
      let granted = false;
      try {
        granted = (await N.getPermissionsAsync()).granted;
      } catch {
        return 'unavailable';
      }
      if (!granted) return enabled ? 'denied' : 'off';
      return enabled ? 'on' : 'off';
    },

    enable,

    /**
     * Right after login / sign-up: ask for notification permission once. Skipped for a guest, when this build or phone cannot do
     * push, when the person already chose in Settings, or when this offer was already made. Answered (allowed or refused) = never
     * offered again; a network or setup failure is not counted, so the next start tries again. Never throws.
     */
    async offerOnce(ownerId: string, signedIn: boolean): Promise<'asked' | 'skipped'> {
      try {
        if (!signedIn) return 'skipped';
        const N = deps.notifications();
        if (!N || !deps.projectId() || !deps.isRealDevice() || deps.platform() === 'other') return 'skipped';
        if ((await deps.prefs.wasAsked(ownerId)) || (await deps.prefs.hasChoice(ownerId))) return 'skipped';
        const result = await enable(ownerId, true);
        if (result === 'ok' || result === 'denied') {
          await deps.prefs.markAsked(ownerId);
          return 'asked';
        }
        return 'skipped';
      } catch {
        return 'skipped';
      }
    },

    /** Turn off: remove the token from the account (best effort) and remember the choice on this phone. */
    async disable(ownerId: string): Promise<void> {
      await deps.prefs.setEnabled(ownerId, false);
      await revoke(ownerId);
    },

    /** App start / token change: keep a turned-on phone registered. Never asks for permission. Never throws. */
    async refresh(ownerId: string): Promise<void> {
      try {
        if (!(await deps.prefs.isEnabled(ownerId))) return;
        const got = await getToken(false);
        if ('reason' in got) return;
        await register(ownerId, got.token);
      } catch {
        /* try again at the next start */
      }
    },

    /** Log out: this phone must stop receiving the person's notifications. The "on" choice is kept for the next login. */
    async revokeForSignOut(ownerId: string): Promise<void> {
      try {
        await Promise.race([revoke(ownerId), new Promise<void>((resolve) => setTimeout(resolve, REVOKE_TIMEOUT_MS))]);
      } catch {
        /* never block logging out */
      }
    },
  } as const;
}

