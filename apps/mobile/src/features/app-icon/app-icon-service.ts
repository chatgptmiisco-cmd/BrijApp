import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { normaliseActiveIcon, isAppIconId, type AppIconId } from './app-icon-catalog';

const log = createLogger('app-icon');

export type ChangeIconResult =
  | { ok: true; active: AppIconId | null }
  | { ok: false; reason: 'unsupported' | 'unknown' | 'failed' };

/**
 * The one entry point to launcher-icon switching for the app (the settings gallery today; remote configuration
 * later can call `changeAppIcon` too). The operating system stores the choice, so it survives restarts and updates.
 */

/** True when this build can change the launcher icon (not Expo Go, not an older build, not a device that refuses). */
export function appIconSupported(): boolean {
  return optionalModules.appIcon()?.isSupported() ?? false;
}

/** The icon the launcher currently shows: an alternate icon, or null for the default. */
export function readActiveAppIcon(): AppIconId | null {
  return normaliseActiveIcon(optionalModules.appIcon()?.getActiveIcon());
}

/** Sets an alternate icon, or restores the default with `null`. Never throws. */
export async function changeAppIcon(id: AppIconId | null): Promise<ChangeIconResult> {
  const mod = optionalModules.appIcon();
  if (!mod || !mod.isSupported()) return { ok: false, reason: 'unsupported' };
  if (id !== null && !isAppIconId(id)) return { ok: false, reason: 'unknown' };
  try {
    const active = await mod.setActiveIcon(id);
    return { ok: true, active: normaliseActiveIcon(active) };
  } catch (error: unknown) {
    log.error('changing the app icon failed', { id, error });
    return { ok: false, reason: 'failed' };
  }
}
