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
const LOCAL_DEFAULTS: Readonly<Record<ModuleId, boolean>> = {
  yatra: true,
  shravan: false,
  passport: false,
  sankalp: true,
  parivar: false,
  seva: false,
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
