import { effectiveFlag, type FlagMap } from '@mera-braj/api-client';
import { MODULES, type ModuleId } from '@mera-braj/domain';

/**
 * Module availability. Flags FAIL CLOSED: anything not explicitly enabled is off, so an unfinished
 * module can never be reached by a deep link or a stale screen (spec §2.1, owner's prompt §18).
 *
 * Each phase turns its own module on when its screens, backend and checks exist. In Phase 04 these
 * are overlaid by server-controlled flags (server-enforced for sensitive features); this local
 * table is only the safe default when no server value is available.
 */

/**
 * Development and preview (staging) builds only. Production is never included, and anything that is not
 * clearly dev, staging or unset is treated as production (fail closed). The environment is a literal
 * `process.env.EXPO_PUBLIC_APP_ENV` access so Expo inlines it at build time.
 */
export function previewFeaturesEnabled(): boolean {
  const env = (process.env.EXPO_PUBLIC_APP_ENV ?? '').trim();
  return env === '' || env === 'dev' || env === 'staging';
}

/**
 * Modules that have only a labelled developer PREVIEW (a test tone for Shravan; self-recorded visits and
 * a QR reader for Passport). They are switched on in development and preview (staging) builds so they can be tried, shown as
 * "Preview", and stay off in production until real content and verification exist.
 */
const PREVIEW_MODULES: readonly ModuleId[] = ['shravan', 'passport', 'parivar', 'seva'];

const LOCAL_DEFAULTS: Readonly<Record<ModuleId, boolean>> = {
  yatra: true,
  shravan: previewFeaturesEnabled(),
  passport: previewFeaturesEnabled(),
  sankalp: true,
  parivar: previewFeaturesEnabled(),
  seva: previewFeaturesEnabled(),
};

/** True when the module is reachable only as a developer preview (so the UI says "Preview"). */
export function isPreviewModule(module: ModuleId): boolean {
  return PREVIEW_MODULES.includes(module) && LOCAL_DEFAULTS[module] === true;
}

export function isModuleEnabled(module: ModuleId): boolean {
  return LOCAL_DEFAULTS[module] === true;
}

/** Server flag key for a module, e.g. `module.yatra` (see supabase/seed.sql). */
export function moduleFlagKey(module: ModuleId): string {
  return `module.${module}`;
}

function localFlagMap(): FlagMap {
  const map: Record<string, boolean> = {};
  for (const m of MODULES) map[moduleFlagKey(m)] = LOCAL_DEFAULTS[m] === true;
  return map;
}

/**
 * Effective availability: the build's local default AND the server kill switch. The server can only
 * switch a module OFF; it can never enable one this build keeps off (fail closed).
 */
export function isModuleEnabledWith(module: ModuleId, serverFlags: FlagMap | undefined): boolean {
  return effectiveFlag(moduleFlagKey(module), localFlagMap(), serverFlags);
}

export const ALL_MODULES = MODULES;
