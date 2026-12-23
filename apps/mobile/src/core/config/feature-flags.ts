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
 * Developer-only tools (the local content editor, sample content, draft library rows). Development and staging builds only; production
 * is never included, and anything that is not
 * clearly dev, staging or unset is treated as production (fail closed). The environment is a literal
 * `process.env.EXPO_PUBLIC_APP_ENV` access so Expo inlines it at build time.
 */
export function previewFeaturesEnabled(): boolean {
  const env = (process.env.EXPO_PUBLIC_APP_ENV ?? '').trim();
  return env === '' || env === 'dev' || env === 'staging';
}

/**
 * Rollout flag of the guide system (welcome stories, tours, tips, Explore Brij, What's New). On in development and staging builds;
 * in production it stays off until `EXPO_PUBLIC_GUIDE=on` is set for a reviewed build. `off` always wins. The variable is read as a
 * literal so Expo inlines it at build time.
 */
export function guideEnabled(): boolean {
  const flag = (process.env.EXPO_PUBLIC_GUIDE ?? '').trim().toLowerCase();
  if (flag === 'off') return false;
  if (flag === 'on') return true;
  return previewFeaturesEnabled();
}

/** Every module is available in development, staging and production. The server kill switch can still turn one off. */
const LOCAL_DEFAULTS: Readonly<Record<ModuleId, boolean>> = {
  yatra: true,
  shravan: true,
  passport: true,
  sankalp: true,
  parivar: true,
  seva: true,
};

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
