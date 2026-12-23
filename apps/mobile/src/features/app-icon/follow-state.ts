/** Saving and reading the Follow state as text. Pure: a damaged or old copy reads as "not following", never as a crash. */
import { normaliseActiveIcon } from './app-icon-catalog.ts';
import { INITIAL_STATE, type FollowState } from './follow-controller.ts';
import { parseRemoteIconConfig, type RemoteIconConfig } from './remote-icon-config.ts';

export const FOLLOW_STATE_KEY = 'mb.app-icon.follow';

function configToJson(c: RemoteIconConfig): Record<string, unknown> {
  const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());
  return {
    enabled: c.enabled,
    icon: c.icon,
    source: c.source,
    defaultIcon: c.defaultIcon,
    restIcon: c.restIcon,
    festival: c.festival,
    activeUntil: iso(c.activeUntil),
    updatedAt: iso(c.updatedAt),
    serverTime: iso(c.serverTime),
  };
}

export function serialiseFollowState(s: FollowState): string {
  return JSON.stringify({
    v: 1,
    follow: s.follow,
    lastApplied: s.lastApplied,
    cache: s.cache
      ? { receivedAt: s.cache.receivedAt, config: configToJson(s.cache.config) }
      : null,
  });
}

export function parseFollowState(raw: string | null | undefined): FollowState {
  if (!raw) return INITIAL_STATE;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (o.v !== 1 || typeof o.follow !== 'boolean') return INITIAL_STATE;
    const c =
      typeof o.cache === 'object' && o.cache !== null ? (o.cache as Record<string, unknown>) : null;
    const config = c ? parseRemoteIconConfig(c.config) : null;
    const receivedAt =
      c && typeof c.receivedAt === 'number' && Number.isFinite(c.receivedAt) ? c.receivedAt : null;
    return {
      follow: o.follow,
      lastApplied: normaliseActiveIcon(typeof o.lastApplied === 'string' ? o.lastApplied : null),
      cache: config && receivedAt !== null ? { config, receivedAt } : null,
    };
  } catch {
    return INITIAL_STATE;
  }
}
