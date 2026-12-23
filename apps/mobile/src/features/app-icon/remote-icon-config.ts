/**
 * Remote icon configuration ("Follow Brij"): parsing the server's answer and deciding what, if anything, the phone should do.
 * Pure (no React/Expo imports) so Node tests cover every rule. The server resolves which icon applies (get_app_icon_config,
 * server clock); the phone only decides whether and when to apply it.
 */
import { isAppIconId, type AppIconId } from './app-icon-catalog.ts';

export interface RemoteIconConfig {
  /** The master switch on the server. When false the phone leaves the icon alone. */
  readonly enabled: boolean;
  /** Icon id the server wants now; null = the built-in default icon. May be an id this build does not contain. */
  readonly icon: string | null;
  readonly source: 'off' | 'schedule' | 'pinned' | 'default';
  readonly defaultIcon: string | null;
  /** What applies once the current festival window ends (pinned, else default, else null). */
  readonly restIcon: string | null;
  readonly festival: string | null;
  /** End of the live festival window, ms since epoch. */
  readonly activeUntil: number | null;
  readonly updatedAt: number | null;
  /** Server clock at the time of the answer, ms. */
  readonly serverTime: number;
}

const SOURCES = ['off', 'schedule', 'pinned', 'default'] as const;

function iconField(v: unknown): string | null | undefined {
  if (v === null || v === undefined) return null;
  return typeof v === 'string' && /^[a-z][a-z0-9_]{0,40}$/.test(v) ? v : undefined; // undefined = malformed
}

function timeField(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null;
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : undefined;
}

/** Validates what the server returned. Anything malformed gives null (the phone then does nothing). */
export function parseRemoteIconConfig(raw: unknown): RemoteIconConfig | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.enabled !== 'boolean') return null;
  const icon = iconField(r.icon);
  const defaultIcon = iconField(r.defaultIcon);
  const restIcon = iconField(r.restIcon);
  const activeUntil = timeField(r.activeUntil);
  const updatedAt = timeField(r.updatedAt);
  const serverTime = timeField(r.serverTime);
  const source = (SOURCES as readonly unknown[]).includes(r.source)
    ? (r.source as RemoteIconConfig['source'])
    : undefined;
  if (
    icon === undefined ||
    defaultIcon === undefined ||
    restIcon === undefined ||
    activeUntil === undefined ||
    updatedAt === undefined
  )
    return null;
  if (serverTime === undefined || serverTime === null || source === undefined) return null;
  const festival = typeof r.festival === 'string' ? r.festival.slice(0, 80) : null;
  return {
    enabled: r.enabled,
    icon,
    source,
    defaultIcon,
    restIcon,
    festival,
    activeUntil,
    updatedAt,
    serverTime,
  };
}

/** What a saved or fresh answer asks for at `nowMs` on this phone. `skewMs` = server clock minus phone clock when it was received. */
export interface Target {
  /** The icon the phone should show (null = default). Always one this build contains. */
  readonly icon: AppIconId | null;
  /** True when the server asked for an id this build does not have, so the default was used instead. */
  readonly unsupported: boolean;
  /** The festival currently running, if the answer is still in its window. */
  readonly festival: string | null;
  readonly activeUntil: number | null;
}

export function targetFor(config: RemoteIconConfig, nowMs: number, skewMs = 0): Target {
  const now = nowMs + skewMs;
  let wanted = config.icon;
  let festival = config.festival;
  let until = config.activeUntil;
  // A saved answer can outlive its festival window while the phone is offline: past the end, use what the server said applies after it.
  if (config.source === 'schedule' && until !== null && now >= until) {
    wanted = config.restIcon;
    festival = null;
    until = null;
  }
  if (wanted === null) return { icon: null, unsupported: false, festival, activeUntil: until };
  if (isAppIconId(wanted))
    return { icon: wanted, unsupported: false, festival, activeUntil: until };
  // An id from a newer release of the catalogue: never guess, fall back to the default icon the server named, else the built-in one.
  const fallback = isAppIconId(config.defaultIcon) ? config.defaultIcon : null;
  return { icon: fallback, unsupported: true, festival, activeUntil: until };
}

export type Platform = 'android' | 'ios' | 'other';

export interface FollowInput {
  readonly follow: boolean;
  readonly supported: boolean;
  readonly platform: Platform;
  /** The icon the launcher shows now (null = default). */
  readonly current: AppIconId | null;
  /** The icon this feature last applied itself (null = it never changed the icon). */
  readonly lastApplied: AppIconId | null;
  /** The answer to act on, or null when there is none (offline with no saved copy, server not set up). */
  readonly config: RemoteIconConfig | null;
  readonly nowMs: number;
  readonly skewMs: number;
  /** True when this sync comes from the person's own tap (turning Follow on). */
  readonly userInitiated: boolean;
}

export type FollowDecision =
  | {
      readonly kind: 'none';
      readonly reason: 'off' | 'unsupported' | 'no-config' | 'disabled' | 'already-set';
    }
  /** Change the icon now. `restore` = the server switched remote icons off, so an icon this feature set is taken back. */
  | { readonly kind: 'apply'; readonly icon: AppIconId | null; readonly restore: boolean }
  /** iOS: a change is due but needs the person's tap, because iOS shows a system notice for every icon change. */
  | { readonly kind: 'pending'; readonly icon: AppIconId | null; readonly restore: boolean };

/** iOS only changes the icon in the foreground and always shows a system notice, so a change nobody asked for waits for a tap. */
export function needsTap(platform: Platform, userInitiated: boolean): boolean {
  return platform === 'ios' && !userInitiated;
}

export function decideFollow(i: FollowInput): FollowDecision {
  if (!i.follow) return { kind: 'none', reason: 'off' };
  if (!i.supported) return { kind: 'none', reason: 'unsupported' };
  if (!i.config) return { kind: 'none', reason: 'no-config' };
  const go = (icon: AppIconId | null, restore: boolean): FollowDecision =>
    needsTap(i.platform, i.userInitiated)
      ? { kind: 'pending', icon, restore }
      : { kind: 'apply', icon, restore };

  if (!i.config.enabled) {
    // Remote icons were switched off. Take back an icon this feature set, but never touch one the person chose.
    if (i.lastApplied !== null && i.current === i.lastApplied) return go(null, true);
    return { kind: 'none', reason: 'disabled' };
  }
  const { icon } = targetFor(i.config, i.nowMs, i.skewMs);
  if (icon === i.current) return { kind: 'none', reason: 'already-set' };
  return go(icon, false);
}
