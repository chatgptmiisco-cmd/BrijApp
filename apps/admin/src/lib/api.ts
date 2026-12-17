import { supabase } from './supabase.ts';
import type { AuditRow, FlagRow, InstallRow, JobRow, Overview, Page, StoryRow } from './types.ts';

export class ApiError extends Error {
  constructor(readonly kind: 'forbidden' | 'missing' | 'network' | 'server', message: string) {
    super(message);
  }
}

async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (error.code === '42501') throw new ApiError('forbidden', 'This account is not an admin.');
    if (error.code === 'PGRST202' || error.code === '42883') throw new ApiError('missing', 'The admin backend is not installed yet.');
    if (/fetch|network/i.test(error.message)) throw new ApiError('network', 'Could not reach Supabase.');
    throw new ApiError('server', error.message);
  }
  return data as T;
}

export const api = {
  overview: () => call<Overview>('admin_overview'),
  installs: (f: { env?: string; platform?: string; status?: string }, cursor: number, limit = 25) =>
    call<Page<InstallRow>>('admin_installs', { p_env: f.env ?? null, p_platform: f.platform ?? null, p_status: f.status ?? null, p_limit: limit, p_cursor: cursor }),
  jobs: (status: string | undefined, cursor: number, limit = 25) => call<Page<JobRow>>('admin_bhajan_jobs', { p_status: status ?? null, p_limit: limit, p_cursor: cursor }),
  stories: () => call<StoryRow[]>('admin_stories'),
  flags: () => call<FlagRow[]>('admin_flags'),
  setFlag: (key: string, enabled: boolean, reason: string) => call<{ key: string; enabled: boolean }>('admin_set_flag', { p_key: key, p_enabled: enabled, p_reason: reason }),
  audit: (cursor: number, limit = 30) => call<Page<AuditRow>>('admin_audit', { p_limit: limit, p_cursor: cursor }),
};
