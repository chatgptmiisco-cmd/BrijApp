import { supabase } from './supabase.ts';
import type { AppIconPublic, AppIconsAdmin, Analytics, AuditPage, BhajanStats, BhaktiItem, Command, ContentStats, Coverage, FlagRow, Funnel, Health, JobRow, Me, Moderation, Page, PlaceRow, PlacesQuality, PushStats, Retention, Revision, SankalpStats, SearchHit, SevaOverview, StoryItem, TeamRow, UserDetail, UserRow } from './types.ts';

export class ApiError extends Error {
  constructor(readonly kind: 'forbidden' | 'missing' | 'network' | 'server' | 'rule', message: string) {
    super(message);
  }
}

/** Test fixtures exist only in `vite dev` (never in a production build): open the app with ?fixtures=1 to use them. */
export const fixturesOn = (): boolean => import.meta.env.DEV && (new URLSearchParams(location.search).has('fixtures') || sessionStorage.getItem('mb-fixtures') === '1');
if (import.meta.env.DEV && new URLSearchParams(location.search).has('fixtures')) sessionStorage.setItem('mb-fixtures', '1');

async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (import.meta.env.DEV && fixturesOn()) {
    const { fixture } = await import('./fixtures.ts');
    return (await fixture(fn, args)) as T;
  }
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (error.code === '42501') throw new ApiError('forbidden', 'Your role cannot do this.');
    if (error.code === 'PGRST202' || error.code === '42883') throw new ApiError('missing', 'This part of the admin backend is not installed yet.');
    if (error.code === '22023' || error.code === '23514') throw new ApiError('rule', error.message);
    if (/fetch|network/i.test(error.message)) throw new ApiError('network', 'Could not reach Supabase.');
    throw new ApiError('server', error.message);
  }
  return data as T;
}

export const api = {
  me: () => call<Me>('admin_me'),
  ping: () => call<string>('admin_ping'),
  command: (from: string, to: string) => call<Command>('admin_command', { p_from: from, p_to: to }),
  analytics: (from: string, to: string) => call<Analytics>('admin_analytics', { p_from: from, p_to: to }),
  retention: () => call<Retention>('admin_retention'),
  funnels: () => call<{ key: string; label: string }[]>('admin_funnel_list'),
  funnel: (key: string, from: string, to: string) => call<Funnel>('admin_funnel', { p_key: key, p_from: from, p_to: to }),
  coverage: () => call<Coverage>('admin_coverage'),
  users: (f: { q?: string; status?: string; locale?: string }, cursor: number, limit = 25) => call<Page<UserRow>>('admin_users_list', { p_q: f.q || null, p_status: f.status || null, p_locale: f.locale || null, p_limit: limit, p_cursor: cursor }),
  user: (id: string) => call<UserDetail>('admin_user_detail', { p_id: id }),
  setAccountStatus: (id: string, status: string, reason: string) => call<{ id: string; status: string }>('admin_set_account_status', { p_id: id, p_status: status, p_reason: reason }),
  exportUsers: (f: { status?: string; locale?: string }, reason: string) => call<Record<string, unknown>[]>('admin_users_export', { p_status: f.status || null, p_locale: f.locale || null, p_reason: reason }),
  places: (f: { q?: string; town?: string; issue?: string }, cursor: number, limit = 25) => call<Page<PlaceRow>>('admin_places', { p_q: f.q || null, p_town: f.town || null, p_issue: f.issue || null, p_limit: limit, p_cursor: cursor }),
  placesQuality: () => call<PlacesQuality>('admin_places_quality'),
  contentItems: <K extends 'story' | 'bhakti'>(kind: K, f: { q?: string; status?: string; issue?: string }, cursor: number, limit = 25) =>
    call<Page<K extends 'story' ? StoryItem : BhaktiItem>>('admin_content_items', { p_kind: kind, p_q: f.q || null, p_status: f.status || null, p_issue: f.issue || null, p_limit: limit, p_cursor: cursor }),
  contentStats: () => call<ContentStats>('admin_content_stats'),
  setContentStatus: (kind: string, id: string, status: string, reason: string) => call<{ id: string; status: string; previous: string }>('admin_set_content_status', { p_kind: kind, p_id: id, p_status: status, p_reason: reason }),
  revisions: (kind: string, id: string) => call<Revision[]>('admin_revisions', { p_kind: kind, p_id: id }),
  sankalp: (from: string, to: string) => call<SankalpStats>('admin_sankalp_stats', { p_from: from, p_to: to }),
  bhajanStats: (from: string, to: string) => call<BhajanStats>('admin_bhajan_stats', { p_from: from, p_to: to }),
  jobs: (status: string | undefined, cursor: number, limit = 25) => call<Page<JobRow>>('admin_bhajan_jobs', { p_status: status || null, p_limit: limit, p_cursor: cursor }),
  seva: () => call<SevaOverview>('admin_seva_overview'),
  moderation: () => call<Moderation>('admin_moderation_queue'),
  push: () => call<PushStats>('admin_push_stats'),
  audience: (env?: string, platform?: string) => call<{ devices: number; people: number }>('admin_audience', { p_env: env || null, p_platform: platform || null }),
  draftNotification: (n: { title: string; body: string; route?: string; env?: string; platform?: string }) => call<{ id: string; audience: number }>('admin_notification_draft', { p_title: n.title, p_body: n.body, p_route: n.route || null, p_env: n.env || null, p_platform: n.platform || null }),
  cancelNotification: (id: string) => call<null>('admin_notification_cancel', { p_id: id }),
  health: () => call<Health>('admin_health'),
  search: (q: string) => call<SearchHit[]>('admin_search', { p_q: q }),
  team: () => call<TeamRow[]>('admin_team'),
  setTeam: (email: string, role: string, reason: string) => call<{ user_id: string; role: string }>('admin_team_set', { p_email: email, p_role: role, p_reason: reason }),
  removeTeam: (id: string, reason: string) => call<null>('admin_team_remove', { p_user: id, p_reason: reason }),
  audit: (f: { action?: string; q?: string }, cursor: number, limit = 30) => call<AuditPage>('admin_audit_search', { p_action: f.action || null, p_q: f.q || null, p_limit: limit, p_cursor: cursor }),
  flags: () => call<FlagRow[]>('admin_flags'),
  setFlag: (key: string, enabled: boolean, reason: string) => call<{ key: string; enabled: boolean }>('admin_set_flag', { p_key: key, p_enabled: enabled, p_reason: reason }),
  purgeEvents: (days: number, reason: string) => call<{ deleted: number }>('admin_purge_events', { p_days: days, p_reason: reason }),
  // the seva review actions already exist in the database and check their own admin list
  sevaReviewApplication: (id: string, approve: boolean, note: string) => call<null>('seva_admin_review_application', { p_id: id, p_approve: approve, p_note: note }),
  // Tells the applicant (push) that their request was decided. Best effort: the decision itself is already saved.
  sevaNotifyDecision: async (applicationId: string): Promise<{ sent: number } | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('seva-review-notify', { body: { applicationId } });
      return error ? null : { sent: Number((data as { sent?: number } | null)?.sent ?? 0) };
    } catch { return null; }
  },
  sevaReviewChange: (id: string, approve: boolean) => call<null>('seva_admin_review_change', { p_id: id, p_approve: approve }),
  sevaResolveReport: (id: string, status: 'resolved' | 'dismissed') => call<null>('seva_admin_resolve_report', { p_id: id, p_status: status }),
  sevaSetStatus: (org: string, status: string) => call<null>('seva_admin_set_status', { p_org: org, p_status: status }),
  // App Icon Studio: the existing App icon functions (migration 20261224000000). Nothing here talks to the tables directly.
  appIcons: () => call<AppIconsAdmin>('admin_app_icons'),
  appIconPublic: () => call<AppIconPublic>('get_app_icon_config'),
  setIconSettings: (s: { enabled: boolean; active: string | null; default: string | null }, reason: string) => call<AppIconPublic>('admin_app_icon_settings_set', { p_enabled: s.enabled, p_active_icon: s.active, p_default_icon: s.default, p_reason: reason }),
  setIconAvailable: (id: string, available: boolean, reason: string) => call<null>('admin_app_icon_set_available', { p_id: id, p_available: available, p_reason: reason }),
  saveIconSchedule: (x: { id: string | null; festival: string; icon: string; startsIst: string; endsIst: string; published: boolean }, reason: string) =>
    call<{ id: string; startsAt: string; endsAt: string }>('admin_app_icon_schedule_save', { p_id: x.id, p_festival: x.festival, p_icon: x.icon, p_starts_ist: x.startsIst, p_ends_ist: x.endsIst, p_published: x.published, p_reason: reason }),
  deleteIconSchedule: (id: string, reason: string) => call<null>('admin_app_icon_schedule_delete', { p_id: id, p_reason: reason }),
  /** Recent App icon entries of the audit trail (the audit search takes one exact action at a time). Owner and Support only. */
  iconAudit: async (): Promise<import('./types.ts').AuditRow[]> => {
    const actions = ['app_icon.settings', 'app_icon.availability', 'app_icon.schedule.create', 'app_icon.schedule.update', 'app_icon.schedule.delete'];
    const pages = await Promise.all(actions.map((a) => call<AuditPage>('admin_audit_search', { p_action: a, p_q: null, p_limit: 12, p_cursor: 0 })));
    return pages.flatMap((p) => p.items).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 15);
  },
};
