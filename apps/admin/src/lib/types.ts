export type Role = 'owner' | 'content_manager' | 'support' | 'analyst' | 'viewer';
export interface Me { role: Role; email: string | null; can: { users: boolean; usersManage: boolean; usersExport: boolean; contentWrite: boolean; notify: boolean; flags: boolean; team: boolean; audit: boolean; purge: boolean; health: boolean } }
export interface Page<T> { items: T[]; total: number; next: number | null }
export interface Pair { cur: number | null; prev: number | null }
export interface Command {
  from: string; to: string; days: number; eventsSince: string | null; generatedAt: string;
  kpi: Record<'accountsTotal' | 'newAccounts' | 'newInstalls' | 'yatrasStarted' | 'yatrasCompleted' | 'bhajans' | 'sankalpsCreated' | 'jaapCount' | 'sevaOrgs', Pair>;
  events?: Record<'activeInstalls' | 'sessions' | 'storyPlays' | 'listenSeconds' | 'placesViewed' | 'sevaInteractions', Pair> & { dau: number; wau: number; mau: number; features: { module: string; n: number; installs: number }[] };
  series: { day: string; installs: number; accounts: number; yatras: number; active: number | null }[];
  pending: { storiesInReview: number; bhaktiInReview: number; sevaApplications: number; sevaChanges: number; sevaReports: number };
  health: { bhajanFailed24h: number; bhajanStuck: number; lastHeartbeat: string | null; lastEvent: string | null };
}
export interface Analytics {
  since: string | null; from?: string; to?: string;
  daily?: { day: string; active: number | null; sessions: number | null; newInstalls: number | null }[];
  sessions?: { count: number; avgSeconds: number; perInstall: number | null };
  topScreens?: { screen: string; views: number; installs: number }[];
  journeys?: { a: string; b: string; n: number }[];
  platforms?: { platform: string; app_version: string; installs: number }[];
  locales?: { locale: string; n: number }[];
  installsByPlatform?: { platform: string; n: number }[];
  features?: { module: string; events: number; installs: number; adoption: number | null }[];
}
export interface Retention {
  since: string | null;
  points?: { day: number; cohort: number; retained: number }[];
  cohorts?: { week: string; size: number; retained: number[] }[];
  inactive14d?: number; returning7d?: number; new7d?: number;
  featureRetention?: { module: string; prior: number; returned: number }[];
}
export interface Funnel { key: string; label: string; steps: { label: string; count: number }[] }
export interface Coverage {
  events: { name: string; module: string; description: string; allowed_keys: string[]; total: number; first_at: string | null; last_at: string | null }[];
  sources: Record<string, number>;
}
export interface UserRow { id: string; name: string | null; email: string | null; phone: string | null; locale: string; status: string; created_at: string; last_sign_in_at: string | null; yatras: number; sankalps: number; bhajans: number }
export interface UserDetail {
  id: string; name: string | null; email: string | null; phone: string | null; locale: string; status: string; createdAt: string; lastSignIn: string | null; providers: string[];
  consent: Record<string, string>; devices: { platform: string; env: string; lastSeen: string }[];
  yatras: { id: string; name: string; startedAt: string; km: number; minutes: number; completion: string | null }[]; yatraTotals: { sessions: number; km: number };
  sankalp: { created: number; active: number }; jaap: { total: number; activeDays: number }; bhajans: { created: number; jobs: number; failed: number };
  usage: { event: string; count: number; last: string }[]; unavailable: string[];
}
export interface PlaceRow { id: string; label: string; town: string | null; grp: string; district: string | null; lat: number | null; lon: number | null; rank: number; has_photo: boolean; has_timings: boolean; has_hi: boolean; has_gu: boolean; has_profile: boolean; duplicate: boolean; issues: string[] }
export interface PlacesQuality {
  total: number; withPhoto: number; withTimings: number; withHindi: number; withGujarati: number; withProfile: number; duplicates: { name: string; town: string | null; n: number }[];
  byTown: { town: string; n: number }[]; byGroup: { grp: string; n: number }[]; topViewed: { id: string; label: string; views: number; installs: number }[]; lastLoaded: string | null;
}
export interface StoryItem { id: string; title: string | null; region: string; category: string; status: string; source_status: string; reviewed_by: string | null; reviewed_on: string | null; updated_at: string; issues: string[] }
export interface BhaktiItem { id: string; title: string | null; category: string; deity: string; status: string; source_status: string; text_verified: boolean; updated_at: string; audio: number; audio_licensed: number; issues: string[] }
export interface ContentStats {
  stories: { total: number; byStatus: Record<string, number>; langs: { title: Record<string, number>; body: Record<string, number> }; reviewed: number; audio: number; plays: number; completes: number; topPlayed: { id: string; title: string; plays: number }[] };
  bhakti: { total: number; byStatus: Record<string, number>; withAudio: number; textVerified: number; withArtwork: number; audioLicensed: number; audioTotal: number; byCategory: { category: string; n: number }[]; byDeity: { deity: string; n: number }[]; plays: number; topPlayed: { id: string; title: string; plays: number }[] };
}
export interface Revision { id: number; field: string; old_value: string | null; new_value: string | null; reason: string | null; created_at: string; actor: string }
export interface SankalpStats {
  definitions: number; people: number; byStatus: Record<string, number>; byKind: { kind: string; n: number }[]; byCadence: { cadence: string; n: number }[];
  daily: { day: string; created: number; jaap: number; jaapPeople: number; progress: number }[];
  jaap: { definitions: number; people: number; total: number; streaks: { bucket: string; people: number }[] }; sessions: number;
}
export interface BhajanStats { jobs: number; completed: number; failed: number; open: number; avgSeconds: number | null; costPaise: number; people: number; bhajans: number; byMode: { mode: string; n: number }[]; errors: { category: string; n: number }[]; daily: { day: string; jobs: number; failed: number }[] }
export interface JobRow { id: string; mode: string; status: string; provider: string | null; error_category: string | null; retry_count: number; estimated_cost_paise: number | null; actual_cost_paise: number | null; created_at: string; started_at: string | null; completed_at: string | null }
export interface SevaOverview {
  orgs: number; byStatus: Record<string, number>; byState: { state: string; n: number }[];
  completeness: { phone: number; website: number; description: number; photos: number; coordinates: number; registration: number; denominator: number };
  categories: { category: string; n: number }[]; queue: { applications: number; changes: number; reports: number };
  interactions: { name: string; channel: string; n: number }[]; topViewed: { id: string; name: string; views: number }[];
}
export interface Moderation {
  reports: { id: string; org_id: string; org: string | null; reason: string; note: string; created_at: string }[];
  applications: { id: string; kind: string; org: string | null; name: string | null; created_at: string; documents: number; org_type?: string | null; city?: string | null; district?: string | null; state?: string | null; phone?: string | null; email?: string | null; website?: string | null; reg_number?: string | null; description?: string | null; note?: string | null }[];
  changes: { id: string; org_id: string; org: string | null; fields: string[] | null; created_at: string }[];
}
export interface PushStats {
  tokens: { platform: string; app_env: string; n: number }[]; installs: number; installsWithPush: number; deadTokens: number; opened: number;
  history: { id: string; title: string; body: string; route: string | null; app_env: string | null; platform: string | null; status: string; audience_size: number | null; sent: number | null; failed: number | null; removed: number | null; created_at: string; sent_at: string | null; note: string | null; opened: number }[];
}
export interface Health {
  now: string;
  db: { bytes: number; connections: number; cacheHit: number | null; tables: { name: string; bytes: number; rows: number }[]; slow: { query: string; calls: number; mean_ms: number }[] | null };
  storage: { bucket: string; objects: number; bytes: number }[];
  jobs: { failed24h: number; total24h: number; stuck: number; recentFailures: { id: string; status: string; category: string; provider: string | null; created_at: string }[] };
  push: { tokens: number; dead: number; lastFailedSend: string | null };
  ingest: { eventsLastHour: number; events24h: number; lastEvent: string | null; lastHeartbeat: string | null; lagSeconds: number | null };
  atlas: { places: number; loadedAt: string | null }; audit24h: number;
}
export interface SearchHit { kind: 'place' | 'story' | 'bhakti' | 'seva' | 'flag'; id: string; title: string; sub: string; href: string }
export interface TeamRow { user_id: string; email: string; role: Role; created_at: string; last_sign_in_at: string | null }
export interface AuditRow { id: string; actor: string; actor_role: string | null; action: string; entity_type: string; entity_id: string | null; reason: string | null; metadata: Record<string, unknown>; created_at: string }
export interface AuditPage extends Page<AuditRow> { actions: string[] }
export interface FlagRow { key: string; enabled: boolean; note: string | null; updated_at: string }

// ---- App Icon Studio (backend: supabase/migrations/20261224000000_app_icon_remote_config.sql) ----
export type IconCategory = 'signature' | 'festival';
export type ScheduleStatus = 'draft' | 'upcoming' | 'live' | 'ended';
export interface IconCatalogueRow { id: string; category: IconCategory; name: string; names: Record<string, string>; previewRef: string; available: boolean }
export interface IconSettings { remoteEnabled: boolean; activeIcon: string | null; defaultIcon: string | null; updatedAt: string }
export interface IconScheduleRow { id: string; festival: string; icon: string; published: boolean; startsAt: string; endsAt: string; startsIst: string; endsIst: string; status: ScheduleStatus }
export interface AppIconsAdmin { serverTime: string; settings: IconSettings; catalogue: IconCatalogueRow[]; schedules: IconScheduleRow[] }
/** What phones receive (public get_app_icon_config). */
export interface AppIconPublic { enabled: boolean; icon: string | null; source: 'off' | 'schedule' | 'pinned' | 'default'; defaultIcon: string | null; restIcon: string | null; festival: string | null; activeUntil: string | null; nextChangeAt: string | null; updatedAt: string; serverTime: string }
