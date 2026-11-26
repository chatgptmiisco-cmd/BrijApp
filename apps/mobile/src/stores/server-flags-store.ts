import { parseServerFlags, type FlagMap } from '@mera-braj/api-client';
import type { ModuleId } from '@mera-braj/domain';
import { create } from 'zustand';
import { isModuleEnabledWith } from '@/core/config/feature-flags';
import { preferencesRepository } from '@/core/preferences/preferences-repository';
import { getSupabase } from '@/core/sync/supabase-client';
import { createLogger } from '@/core/telemetry/logger';

const log = createLogger('flags');
const CACHE_KEY = 'server_flags_v1';

interface ServerFlagsState {
  /** undefined = never loaded: local defaults apply (never "all on"). */
  readonly flags: FlagMap | undefined;
  /** Loads the last known flags from this phone, then asks the server. Never throws. */
  refresh(): Promise<void>;
}

export const useServerFlagsStore = create<ServerFlagsState>()((set) => ({
  flags: undefined,
  async refresh() {
    try {
      const stored = (await preferencesRepository.loadAll()).find((r) => r.key === CACHE_KEY);
      if (stored) set({ flags: parseServerFlags(JSON.parse(stored.value) as unknown) });
    } catch (error) {
      log.warn('cached flags unreadable; using local defaults', error);
    }
    const client = getSupabase();
    if (!client) return;
    try {
      const { data, error } = await client.from('feature_flags').select('key, enabled');
      if (error) throw error;
      const rows = data as { key: string; enabled: boolean }[];
      set({ flags: parseServerFlags(rows) });
      await preferencesRepository.save(CACHE_KEY, JSON.stringify(rows));
    } catch (error) {
      // Offline or backend down: keep the cached (or local) values. Never fail open.
      log.warn('could not refresh server flags', error);
    }
  },
}));

/** Reactive module availability = build default AND server kill switch. */
export function useModuleEnabled(module: ModuleId): boolean {
  const flags = useServerFlagsStore((s) => s.flags);
  return isModuleEnabledWith(module, flags);
}
