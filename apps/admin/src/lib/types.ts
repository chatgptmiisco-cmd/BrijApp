export interface InstallSummary {
  app_env: string; platform: string; installs_not_known_gone: number; live_now: number; used_last_24h: number; used_last_7d: number;
  used_last_30d: number; silent_30_days_or_more: number; known_uninstalled: number; total_ever_seen: number;
}
export interface Overview {
  generatedAt: string;
  role: 'owner' | 'viewer';
  installs: null | { summary: InstallSummary[]; versions: { app_version: string; platform: string; n: number }[]; daily: { day: string; new_installs: number; last_opened: number }[] };
  accounts: null | { total: number; byLocale: Record<string, number>; byStatus: Record<string, number>; daily: { day: string; signups: number }[] };
  consent: null | Record<string, number>;
  yatra: null | { sessions: number; distanceKm: number; uncertain: number; daily: { day: string; sessions: number }[] };
  bhajan: null | { bhajans: number; jobsByStatus: Record<string, number>; costPaise: number; daily: { day: string; jobs: number }[] };
  content: null | { bhakti: number; stories: Record<string, number>; atlasPlaces: number; atlasByTown: Record<string, number> };
  push: null | { platform: string; app_env: string; n: number }[];
  flags?: { total: number; enabled: number };
  audit24h?: number;
}
export interface Page<T> { items: T[]; total: number; next: number | null }
export interface InstallRow {
  install_id: string; platform: string; app_env: string; app_version: string; os_version: string | null; state: string; status: string;
  first_seen_at: string; last_seen_at: string; last_active_at: string | null; beats: number;
}
export interface JobRow {
  id: string; mode: string; status: string; provider: string | null; error_category: string | null; retry_count: number;
  estimated_cost_paise: number | null; actual_cost_paise: number | null; created_at: string; started_at: string | null; completed_at: string | null;
}
export interface StoryRow { id: string; title: string; region: string; category: string; source_status: string; status: string; reviewed_by: string | null; reviewed_on: string | null; sort_priority: number }
export interface FlagRow { key: string; enabled: boolean; note: string | null; updated_at: string }
export interface AuditRow { id: string; actor: string; actor_role: string | null; action: string; entity_type: string; entity_id: string | null; reason: string | null; created_at: string }
