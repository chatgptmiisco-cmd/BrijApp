/**
 * "Follow Brij" controller: when to fetch, what to remember, and when to touch the launcher icon.
 * All platform pieces are injected (`FollowDeps`) so Node tests drive it with fakes; follow-runtime.ts wires the real ones.
 *
 * Network use is deliberately minimal: nothing at all unless the person turned Follow on; then one call at launch and one when the app
 * returns to the foreground (at most every MIN_REFETCH_MS). No timers, no background work.
 */
import type { AppIconId } from './app-icon-catalog.ts';
import {
  decideFollow,
  targetFor,
  type FollowDecision,
  type Platform,
  type RemoteIconConfig,
} from './remote-icon-config.ts';

export const MIN_REFETCH_MS = 10 * 60 * 1000;

export interface FollowState {
  /** The person turned Follow Brij on. Off by default; any manual icon choice turns it off. */
  readonly follow: boolean;
  /** The icon this feature last applied (null = it has not changed the icon). */
  readonly lastApplied: AppIconId | null;
  /** The last good server answer, for offline use, with the phone clock when it arrived. */
  readonly cache: { readonly config: RemoteIconConfig; readonly receivedAt: number } | null;
}

export const INITIAL_STATE: FollowState = { follow: false, lastApplied: null, cache: null };

export interface FollowDeps {
  loadState(): Promise<FollowState>;
  saveState(state: FollowState): Promise<void>;
  /** Fetches and validates the answer; null on any failure (offline, server not set up, malformed). */
  fetchConfig(): Promise<RemoteIconConfig | null>;
  supported(): boolean;
  readCurrent(): AppIconId | null;
  changeIcon(id: AppIconId | null): Promise<boolean>;
  platform(): Platform;
  now(): number;
}

export type Pending = { readonly icon: AppIconId | null; readonly restore: boolean };

/** What the screen shows about Follow. */
export interface FollowView {
  readonly hydrated: boolean;
  readonly follow: boolean;
  readonly supported: boolean;
  /** Last known answer (fresh or saved), already reduced to this build's icons. */
  readonly festival: string | null;
  readonly activeUntil: number | null;
  readonly remoteEnabled: boolean | null;
  /** True when the last attempt could not reach the server and the saved copy (if any) was used. */
  readonly offline: boolean;
  readonly unsupportedIcon: boolean;
  readonly pending: Pending | null;
  readonly busy: boolean;
}

export type SyncTrigger = 'launch' | 'foreground' | 'user';

export function createFollowController(deps: FollowDeps) {
  let state: FollowState = INITIAL_STATE;
  let hydrated = false;
  let lastFetchAt = 0;
  let offline = false;
  let pending: Pending | null = null;
  let busy = false;
  let running: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  let view: FollowView | null = null;

  const compute = (): FollowView => {
    const cfg = state.cache?.config ?? null;
    const skew = state.cache ? state.cache.config.serverTime - state.cache.receivedAt : 0;
    const t = cfg ? targetFor(cfg, deps.now(), skew) : null;
    return {
      hydrated,
      follow: state.follow,
      supported: deps.supported(),
      festival: t?.festival ?? null,
      activeUntil: t?.activeUntil ?? null,
      remoteEnabled: cfg ? cfg.enabled : null,
      offline,
      unsupportedIcon: t?.unsupported ?? false,
      pending,
      busy,
    };
  };
  const emit = () => {
    view = compute();
    listeners.forEach((l) => l());
  };
  const persist = async (next: FollowState) => {
    state = next;
    try {
      await deps.saveState(next);
    } catch {
      /* the in-memory copy still drives this session */
    }
  };
  const ensureHydrated = async () => {
    if (hydrated) return;
    try {
      state = await deps.loadState();
    } catch {
      state = INITIAL_STATE;
    }
    hydrated = true;
    emit();
  };

  const execute = async (decision: FollowDecision): Promise<void> => {
    if (decision.kind === 'pending') {
      pending = { icon: decision.icon, restore: decision.restore };
      return;
    }
    pending = null;
    if (decision.kind !== 'apply') return;
    // Re-check just before changing: never repeat a change the launcher already shows.
    if (deps.readCurrent() === decision.icon) return;
    const ok = await deps.changeIcon(decision.icon);
    if (ok) await persist({ ...state, lastApplied: decision.restore ? null : decision.icon });
  };

  async function runSync(trigger: SyncTrigger): Promise<void> {
    await ensureHydrated();
    if (!state.follow || !deps.supported()) return emit();
    busy = true;
    emit();
    try {
      const stale = deps.now() - lastFetchAt >= MIN_REFETCH_MS;
      if (trigger === 'launch' || trigger === 'user' || stale || !state.cache) {
        const fresh = await deps.fetchConfig();
        lastFetchAt = deps.now();
        if (fresh) {
          offline = false;
          await persist({ ...state, cache: { config: fresh, receivedAt: deps.now() } });
        } else {
          offline = true;
        }
      }
      const cfg = state.cache?.config ?? null;
      await execute(
        decideFollow({
          follow: state.follow,
          supported: deps.supported(),
          platform: deps.platform(),
          current: deps.readCurrent(),
          lastApplied: state.lastApplied,
          config: cfg,
          nowMs: deps.now(),
          skewMs: state.cache ? state.cache.config.serverTime - state.cache.receivedAt : 0,
          userInitiated: trigger === 'user',
        }),
      );
    } finally {
      busy = false;
      emit();
    }
  }

  const sync = (trigger: SyncTrigger): Promise<void> => {
    if (running) return running;
    running = runSync(trigger)
      .catch(() => undefined)
      .finally(() => {
        running = null;
      });
    return running;
  };

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getView(): FollowView {
      return (view ??= compute());
    },
    /** Launch / foreground / the person's tap. Overlapping calls share one run. Never throws. */
    sync,
    async setFollow(on: boolean): Promise<void> {
      await ensureHydrated();
      if (running) await running;
      pending = null;
      await persist({ ...state, follow: on });
      emit();
      if (on) await sync('user');
    },
    /** The person picked an icon themselves: that choice wins and Follow stops, so it is never overwritten. */
    async manualChoice(): Promise<void> {
      await ensureHydrated();
      if (running) await running;
      pending = null;
      if (state.follow || state.lastApplied !== null)
        await persist({ ...state, follow: false, lastApplied: null });
      emit();
    },
    /** iOS: the person tapped "Apply" on a waiting change. */
    async applyPending(): Promise<boolean> {
      await ensureHydrated();
      const p = pending;
      if (!p) return false;
      busy = true;
      emit();
      try {
        const ok = await deps.changeIcon(p.icon);
        if (ok) {
          pending = null;
          await persist({ ...state, lastApplied: p.restore ? null : p.icon });
        }
        return ok;
      } finally {
        busy = false;
        emit();
      }
    },
  };
}

export type FollowController = ReturnType<typeof createFollowController>;
