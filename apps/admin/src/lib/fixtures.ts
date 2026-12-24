// Development-only test data, used for screenshots and UI tests when the app is opened with ?fixtures=1.
// This file is only reachable from a `import.meta.env.DEV` branch, so production builds never include it.
import type { Role } from './types.ts';

const DAY = 86400000;
const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString();
const day = (offsetDays: number) => iso(offsetDays).slice(0, 10);
const wave = (i: number, base: number, amp: number) => Math.max(0, Math.round(base + amp * Math.sin(i / 2.3) + (i % 5)));
const days = (n: number) => Array.from({ length: n }, (_, i) => n - 1 - i).map((o) => -o);
const role: Role = 'owner';
const stories = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `story-${i + 1}`, title: `Test story ${i + 1}`, region: ['mathura', 'vrindavan', 'govardhan', 'barsana'][i % 4]!, category: 'leela', status: ['published', 'review', 'draft'][i % 3]!, source_status: 'cited', reviewed_by: i % 2 ? 'reviewer' : null, reviewed_on: null, updated_at: iso(-i), issues: i % 3 ? ['no_gujarati_script'] : [] }));
const bhakti = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `bh-${i + 1}`, title: `Test composition ${i + 1}`, category: ['aarti', 'chalisa', 'bhajan'][i % 3]!, deity: 'krishna', status: ['published', 'review', 'draft'][i % 3]!, source_status: 'cited', text_verified: i % 4 !== 0, updated_at: iso(-i), audio: i % 3, audio_licensed: i % 2, issues: i % 3 ? [] : ['no_audio'] }));
const page = <T,>(all: T[], cursor: number, limit: number) => ({ items: all.slice(cursor, cursor + limit), total: all.length, next: cursor + limit < all.length ? cursor + limit : null });


// ---- App Icon Studio fixtures: an in-memory copy of the App icon backend so the screen can be tried with no production data. ----
const ICON_ROWS: [string, string, string][] = [
  ['divine_bansuri', 'signature', 'Divine Bansuri'],
  ['celestial_krishna', 'signature', 'Celestial Krishna'],
  ['eternal_radha_krishna', 'signature', 'Eternal Radha Krishna'],
  ['sacred_lotus_morpankh', 'signature', 'Sacred Lotus Morpankh'],
  ['divine_morpankh', 'signature', 'Divine Morpankh'],
  ['krishna_under_the_moon', 'signature', 'Krishna Under the Moon'],
  ['shri_radha', 'signature', 'Shri Radha'],
  ['celestial_bansuri', 'signature', 'Celestial Bansuri'],
  ['radha_krishna', 'signature', 'Radha Krishna'],
  ['mystical_vrindavan', 'signature', 'Mystical Vrindavan'],
  ['holi', 'festival', 'Holi'],
  ['janmashtami', 'festival', 'Janmashtami'],
  ['radhashtami', 'festival', 'Radhashtami'],
  ['diwali', 'festival', 'Diwali'],
  ['govardhan_puja', 'festival', 'Govardhan Puja'],
  ['guru_purnima', 'festival', 'Guru Purnima'],
  ['sharad_purnima', 'festival', 'Sharad Purnima'],
  ['basant_panchami', 'festival', 'Basant Panchami'],
  ['kartik_deepdaan', 'festival', 'Kartik Deepdaan'],
  ['phoolon_ki_holi', 'festival', 'Phoolon Ki Holi'],
  ['jhulan_utsav', 'festival', 'Jhulan Utsav'],
  ['gopashtami', 'festival', 'Gopashtami'],
];
const IST_MS = 330 * 60000;
const istMs = (local: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(local)!; return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!) - IST_MS; };
const istStr = (ms: number) => new Date(ms + IST_MS).toISOString().slice(0, 16).replace('T', ' ');
const icons = {
  catalogue: ICON_ROWS.map(([id, category, name]) => ({ id, category, name, names: {}, previewRef: `assets/app-icons/thumbs/${id}.webp`, available: true })),
  settings: { remoteEnabled: false, activeIcon: null as string | null, defaultIcon: 'shri_radha' as string | null, updatedAt: new Date().toISOString() },
  schedules: [] as { id: string; festival: string; icon: string; published: boolean; startsAt: string; endsAt: string }[],
};
{
  const d = (o: number, h = 0) => new Date(Date.now() + o * DAY + h * 3600000).toISOString();
  icons.schedules.push(
    { id: 'fx-1', festival: 'Holi', icon: 'holi', published: true, startsAt: d(12), endsAt: d(14) },
    { id: 'fx-2', festival: 'Janmashtami', icon: 'janmashtami', published: false, startsAt: d(40), endsAt: d(42) },
    { id: 'fx-3', festival: 'Basant Panchami', icon: 'basant_panchami', published: true, startsAt: d(-30), endsAt: d(-28) },
  );
}
const iconView = () => ({
  serverTime: new Date().toISOString(),
  settings: icons.settings,
  catalogue: icons.catalogue,
  schedules: icons.schedules.map((s) => {
    const now = Date.now();
    return { ...s, startsIst: istStr(Date.parse(s.startsAt)), endsIst: istStr(Date.parse(s.endsAt)), status: !s.published ? 'draft' : now < Date.parse(s.startsAt) ? 'upcoming' : now < Date.parse(s.endsAt) ? 'live' : 'ended' };
  }).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
});
const iconPublic = () => {
  const now = Date.now();
  const ok = (id: string | null) => !!id && icons.catalogue.some((c) => c.id === id && c.available);
  const live = icons.schedules.find((s) => s.published && ok(s.icon) && Date.parse(s.startsAt) <= now && now < Date.parse(s.endsAt));
  const st = icons.settings;
  const rest = ok(st.activeIcon) ? st.activeIcon : ok(st.defaultIcon) ? st.defaultIcon : null;
  const res = !st.remoteEnabled ? { enabled: false, icon: null, source: 'off' } : live ? { enabled: true, icon: live.icon, source: 'schedule' } : { enabled: true, icon: rest, source: ok(st.activeIcon) ? 'pinned' : 'default' };
  return { ...res, defaultIcon: ok(st.defaultIcon) ? st.defaultIcon : null, restIcon: rest, festival: live?.festival ?? null, activeUntil: live?.endsAt ?? null, nextChangeAt: null, updatedAt: st.updatedAt, serverTime: new Date().toISOString() };
};
function need(reason: unknown) { if (typeof reason !== 'string' || reason.trim().length < 3) throw new Error('a reason is required'); }
function iconFixture(fn: string, a: Record<string, unknown>): unknown {
  if (role !== 'owner' && fn !== 'admin_app_icons' && fn !== 'get_app_icon_config') throw new Error('Your role cannot do this.');
  switch (fn) {
    case 'admin_app_icons': return iconView();
    case 'get_app_icon_config': return iconPublic();
    case 'admin_app_icon_settings_set': need(a.p_reason); Object.assign(icons.settings, { remoteEnabled: !!a.p_enabled, activeIcon: a.p_active_icon ?? null, defaultIcon: a.p_default_icon ?? null, updatedAt: new Date().toISOString() }); return iconPublic();
    case 'admin_app_icon_set_available': need(a.p_reason); icons.catalogue.find((c) => c.id === a.p_id)!.available = !!a.p_available; return null;
    case 'admin_app_icon_schedule_delete': need(a.p_reason); icons.schedules = icons.schedules.filter((s) => s.id !== a.p_id); return null;
    case 'admin_app_icon_schedule_save': {
      need(a.p_reason);
      const s = istMs(String(a.p_starts_ist)); const e = istMs(String(a.p_ends_ist));
      if (e <= s) throw new Error('the end must be after the start');
      const clash = a.p_published === false ? undefined : icons.schedules.find((x) => x.published && x.id !== a.p_id && Date.parse(x.startsAt) < e && s < Date.parse(x.endsAt));
      if (clash) throw new Error(`overlaps "${clash.festival}" (${istStr(Date.parse(clash.startsAt))} to ${istStr(Date.parse(clash.endsAt))} IST)`);
      const row = { id: String(a.p_id ?? `fx-${Math.random().toString(36).slice(2, 8)}`), festival: String(a.p_festival).trim(), icon: String(a.p_icon), published: a.p_published !== false, startsAt: new Date(s).toISOString(), endsAt: new Date(e).toISOString() };
      const i = icons.schedules.findIndex((x) => x.id === row.id);
      if (i >= 0) icons.schedules[i] = row; else icons.schedules.push(row);
      return { id: row.id, startsAt: row.startsAt, endsAt: row.endsAt };
    }
    default: return undefined;
  }
}

export async function fixture(fn: string, a: Record<string, unknown>): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 120));
  if (fn.includes('app_icon')) return iconFixture(fn, a);
  if (fn === 'admin_audit_search' && String(a.p_action ?? '').startsWith('app_icon')) return { items: a.p_action === 'app_icon.settings' ? [{ id: 'fx-a1', actor: 'test.admin@example.test', actor_role: 'owner', action: 'app_icon.settings', entity_type: 'app_icon_settings', entity_id: 'singleton', reason: 'fixture example', metadata: { enabled: false, active: null, default: 'shri_radha' }, created_at: iso(-1) }] : [], total: 0, next: null, actions: [] };
  const cursor = Number(a.p_cursor ?? 0);
  const limit = Number(a.p_limit ?? 25);
  switch (fn) {
    case 'admin_me': return { role, email: 'test.admin@example.test', can: { users: true, usersManage: true, usersExport: true, contentWrite: true, notify: true, flags: true, team: true, audit: true, purge: true, health: true } };
    case 'admin_ping': return 'ok';
    case 'admin_command': {
      const n = Math.max(1, Math.round((Date.parse(String(a.p_to)) - Date.parse(String(a.p_from))) / DAY) + 1);
      const p = (c: number) => ({ cur: c, prev: Math.round(c * 0.86) });
      return { from: a.p_from, to: a.p_to, days: n, eventsSince: iso(-12), generatedAt: iso(0),
        kpi: { accountsTotal: { cur: 412, prev: null }, newAccounts: p(58), newInstalls: p(140), yatrasStarted: p(73), yatrasCompleted: p(41), bhajans: p(19), sankalpsCreated: p(66), jaapCount: p(48210), sevaOrgs: { cur: 180, prev: null } },
        events: { activeInstalls: p(96), sessions: p(512), storyPlays: p(204), listenSeconds: p(38400), placesViewed: p(330), sevaInteractions: p(21), dau: 38, wau: 91, mau: 160, features: [{ module: 'shravan', n: 204, installs: 61 }, { module: 'yatra', n: 120, installs: 44 }, { module: 'sankalp', n: 66, installs: 30 }] },
        series: days(n).map((o, i) => ({ day: day(o), installs: wave(i, 4, 3), accounts: wave(i, 2, 1), yatras: wave(i, 3, 2), active: wave(i, 30, 9) })),
        pending: { storiesInReview: 7, bhaktiInReview: 12, sevaApplications: 3, sevaChanges: 2, sevaReports: 1 }, health: { bhajanFailed24h: 1, bhajanStuck: 0, lastHeartbeat: iso(-0.01), lastEvent: iso(-0.002) } };
    }
    case 'admin_analytics': {
      const n = Math.max(1, Math.round((Date.parse(String(a.p_to)) - Date.parse(String(a.p_from))) / DAY) + 1);
      return { since: iso(-12), daily: days(n).map((o, i) => ({ day: day(o), active: wave(i, 30, 9), sessions: wave(i, 60, 15), newInstalls: wave(i, 4, 3) })), sessions: { count: 512, avgSeconds: 312, perInstall: 3.4 },
        topScreens: [['/', 410], ['/shravan', 220], ['/atlas', 180], ['/yatra', 140], ['/bhakti', 96], ['/sankalp', 80]].map(([screen, views]) => ({ screen, views, installs: Math.round(Number(views) / 3) })),
        journeys: [{ a: '/', b: '/shravan', n: 120 }, { a: '/', b: '/atlas', n: 90 }, { a: '/atlas', b: '/yatra', n: 44 }], platforms: [{ platform: 'android', app_version: '1.0.0', installs: 120 }, { platform: 'ios', app_version: '1.0.0', installs: 30 }], installsByPlatform: [{ platform: 'android', n: 120 }, { platform: 'ios', n: 30 }],
        features: [{ module: 'shravan', events: 204, installs: 61, adoption: 40.7 }, { module: 'yatra', events: 120, installs: 44, adoption: 29.3 }, { module: 'sankalp', events: 66, installs: 30, adoption: 20 }] };
    }
    case 'admin_retention': return { since: iso(-40), points: [{ day: 1, cohort: 120, retained: 54 }, { day: 7, cohort: 90, retained: 27 }, { day: 30, cohort: 20, retained: 4 }], cohorts: [0, 1, 2, 3].map((w) => ({ week: day(-7 * (4 - w)), size: 40 + w * 5, retained: [100, 44, 31, 24].slice(0, 4 - w).map((x) => Math.round((x * (40 + w * 5)) / 100)) })), inactive14d: 61, returning7d: 77, new7d: 33, featureRetention: [{ module: 'shravan', prior: 50, returned: 31 }] };
    case 'admin_funnel_list': return [{ key: 'onboarding', label: 'Onboarding' }, { key: 'registration', label: 'Registration' }, { key: 'yatra', label: 'Yatra' }];
    case 'admin_funnel': return { key: a.p_key, label: String(a.p_key), steps: [{ label: 'Opened app', count: 400 }, { label: 'Viewed a place', count: 230 }, { label: 'Started a yatra', count: 90 }, { label: 'Completed a yatra', count: 41 }] };
    case 'admin_coverage': return { events: ['app_open', 'screen_view', 'signup', 'yatra_start', 'yatra_complete', 'story_play', 'bhakti_play', 'passport_stamp'].map((name, i) => ({ name, module: ['app', 'app', 'auth', 'yatra', 'yatra', 'shravan', 'bhakti', 'passport'][i]!, description: `Test description for ${name}`, allowed_keys: i % 2 ? ['id'] : [], total: i < 6 ? 100 * (i + 1) : 0, first_at: iso(-12), last_at: i < 6 ? iso(-0.1 * i) : null })), sources: {} };
    case 'admin_users_list': return page(Array.from({ length: 60 }, (_, i) => ({ id: `u${i}`, name: i % 7 === 3 ? null : `Test User ${i}`, email: i % 7 === 3 ? null : `test.user${i}@example.test`, phone: i % 7 === 3 ? `9198765${String(10000 + i).slice(-5)}` : null, locale: ['en', 'hi', 'gu'][i % 3]!, status: i % 17 === 0 ? 'suspended' : 'active', created_at: iso(-i * 2), last_sign_in_at: i % 5 ? iso(-i) : null, yatras: i % 4, sankalps: i % 3, bhajans: i % 2 })), cursor, limit);
    case 'admin_user_detail': return { id: a.p_id, name: 'Test User 1', email: 'test.user1@example.test', phone: null, locale: 'hi', status: 'active', createdAt: iso(-30), lastSignIn: iso(-1), providers: ['email'], consent: { analytics: 'granted', push: 'denied' }, devices: [{ platform: 'android', env: 'production', lastSeen: iso(-1) }], yatras: [{ id: 'y1', name: 'Test parikrama', startedAt: iso(-3), km: 12.4, minutes: 190, completion: 'completed' }], yatraTotals: { sessions: 3, km: 31.2 }, sankalp: { created: 2, active: 1 }, jaap: { total: 1080, activeDays: 9 }, bhajans: { created: 1, jobs: 2, failed: 1 }, usage: [{ event: 'story_play', count: 7, last: iso(-1) }], unavailable: ['sankalp titles', 'yatra points', 'push tokens'] };
    case 'admin_places': return page(Array.from({ length: 49 }, (_, i) => ({ id: `p${i}`, label: `Test place ${i + 1}`, town: ['Mathura', 'Vrindavan', 'Govardhan'][i % 3]!, grp: 'temple', district: 'Mathura', lat: 27.5, lon: 77.6, rank: i, has_photo: i % 5 !== 0, has_timings: i % 4 !== 0, has_hi: true, has_gu: i % 6 !== 0, has_profile: true, duplicate: false, issues: i % 5 === 0 ? ['no_photo'] : [] })), cursor, limit);
    case 'admin_places_quality': return { total: 49, withPhoto: 40, withTimings: 37, withHindi: 49, withGujarati: 41, withProfile: 49, duplicates: [], byTown: [{ town: 'Mathura', n: 17 }, { town: 'Vrindavan', n: 16 }, { town: 'Govardhan', n: 16 }], byGroup: [{ grp: 'temple', n: 49 }], topViewed: [{ id: 'p1', label: 'Test place 2', views: 44, installs: 21 }], lastLoaded: iso(-5) };
    case 'admin_content_items': return page<unknown>(a.p_kind === 'story' ? stories(50) : bhakti(147), cursor, limit);
    case 'admin_content_stats': return { stories: { total: 50, byStatus: { published: 30, review: 7, draft: 13 }, langs: { title: { en: 50, hi: 50, gu: 44, hinglish: 50 }, body: { en: 50, hi: 48, gu: 31, hinglish: 50 } }, reviewed: 26, audio: 12, plays: 204, completes: 88, topPlayed: [{ id: 's1', title: 'Test story 1', plays: 40 }, { id: 's2', title: 'Test story 2', plays: 31 }] }, bhakti: { total: 147, byStatus: { published: 100, review: 12, draft: 35 }, withAudio: 80, textVerified: 110, withArtwork: 90, audioLicensed: 55, audioTotal: 120, byCategory: [{ category: 'aarti', n: 40 }, { category: 'bhajan', n: 70 }, { category: 'chalisa', n: 37 }], byDeity: [{ deity: 'krishna', n: 80 }, { deity: 'radha', n: 30 }], plays: 0, topPlayed: [] } };
    case 'admin_set_content_status': return { id: a.p_id, status: a.p_status, previous: 'draft' };
    case 'admin_revisions': return [{ id: 1, field: 'status', old_value: 'draft', new_value: 'review', reason: 'Ready for check', created_at: iso(-2), actor: 'test.admin@example.test' }];
    case 'admin_sankalp_stats': return { definitions: 150, people: 62, byStatus: { active: 90, completed: 40, paused: 20 }, byKind: [{ kind: 'jaap', n: 80 }, { kind: 'yatra', n: 40 }, { kind: 'seva', n: 30 }], byCadence: [{ cadence: 'daily', n: 90 }, { cadence: 'weekly', n: 40 }], daily: days(14).map((o, i) => ({ day: day(o), created: wave(i, 5, 3), jaap: wave(i, 3000, 900), jaapPeople: wave(i, 10, 4), progress: wave(i, 20, 6) })), jaap: { definitions: 80, people: 41, total: 48210, streaks: [{ bucket: '1-3 days', people: 20 }, { bucket: '4-7 days', people: 12 }, { bucket: '8+ days', people: 9 }] }, sessions: 0 };
    case 'admin_bhajan_stats': return { jobs: 40, completed: 33, failed: 5, open: 2, avgSeconds: 96, costPaise: 12400, people: 14, bhajans: 28, byMode: [{ mode: 'compose', n: 30 }], errors: [{ category: 'provider_timeout', n: 3 }, { category: 'content_rule', n: 2 }], daily: days(14).map((o, i) => ({ day: day(o), jobs: wave(i, 3, 2), failed: i % 6 === 0 ? 1 : 0 })) };
    case 'admin_bhajan_jobs': return page(Array.from({ length: 40 }, (_, i) => ({ id: `j${i}`, mode: 'compose', status: ['completed', 'failed', 'completed'][i % 3]!, provider: 'provider-a', error_category: i % 3 === 1 ? 'provider_timeout' : null, retry_count: i % 3 === 1 ? 2 : 0, estimated_cost_paise: 300, actual_cost_paise: 280, created_at: iso(-i / 4), started_at: iso(-i / 4), completed_at: iso(-i / 4 + 0.001) })), cursor, limit);
    case 'admin_seva_overview': return { orgs: 180, byStatus: { listed: 150, verified: 20, pending: 10 }, byState: [{ state: 'Uttar Pradesh', n: 90 }, { state: 'Rajasthan', n: 40 }], completeness: { phone: 150, website: 90, description: 170, photos: 60, coordinates: 140, registration: 110, denominator: 180 }, categories: [], queue: { applications: 3, changes: 2, reports: 1 }, interactions: [{ name: 'seva_contact', channel: 'call', n: 12 }, { name: 'seva_contact', channel: 'whatsapp', n: 9 }], topViewed: [{ id: 'o1', name: 'Test organisation', views: 33 }] };
    case 'admin_moderation_queue': return { reports: [{ id: 'r1', org_id: 'o1', org: 'Test organisation', reason: 'wrong_phone', note: 'Number is not reachable', created_at: iso(-1) }], applications: [{ id: 'a1', kind: 'new', org: null, name: 'Test Seva Trust', created_at: iso(-2), documents: 2 }], changes: [{ id: 'c1', org_id: 'o1', org: 'Test organisation', fields: ['phone', 'website'], created_at: iso(-1) }] };
    case 'admin_push_stats': return { tokens: [{ platform: 'android', app_env: 'production', n: 40 }], installs: 150, installsWithPush: 40, deadTokens: 3, opened: 0, history: [{ id: 'n1', title: 'Test notification', body: 'A test message', route: '/shravan', app_env: 'production', platform: null, status: 'sent', audience_size: 40, sent: 38, failed: 2, removed: 1, created_at: iso(-3), sent_at: iso(-3), note: null, opened: 0 }] };
    case 'admin_audience': return { devices: 40, people: 22 };
    case 'admin_notification_draft': return { id: 'n2', audience: 40 };
    case 'admin_health': return { now: iso(0), db: { bytes: 31457280, connections: 12, cacheHit: 99.4, tables: [{ name: 'atlas_places', bytes: 9000000, rows: 49 }, { name: 'bhakti_compositions', bytes: 4000000, rows: 147 }, { name: 'app_events', bytes: 1000000, rows: 2100 }], slow: [{ query: 'select * from test_query', calls: 120, mean_ms: 14.2 }] }, storage: [{ bucket: 'bhakti-audio', objects: 120, bytes: 520000000 }], jobs: { failed24h: 1, total24h: 9, stuck: 0, recentFailures: [{ id: 'j1', status: 'failed', category: 'provider_timeout', provider: 'provider-a', created_at: iso(-0.2) }] }, push: { tokens: 40, dead: 3, lastFailedSend: null }, ingest: { eventsLastHour: 88, events24h: 1500, lastEvent: iso(-0.001), lastHeartbeat: iso(-0.01), lagSeconds: 4 }, atlas: { places: 49, loadedAt: iso(-5) }, audit24h: 6 };
    case 'admin_search': return [{ kind: 'place', id: 'p1', title: 'Test place 1', sub: 'Mathura', href: '/places' }];
    case 'admin_team': return [{ user_id: 't1', email: 'test.admin@example.test', role: 'owner', created_at: iso(-20), last_sign_in_at: iso(0) }, { user_id: 't2', email: 'analyst@example.test', role: 'analyst', created_at: iso(-5), last_sign_in_at: null }];
    case 'admin_audit_search': return { ...page(Array.from({ length: 40 }, (_, i) => ({ id: i, actor: 'test.admin@example.test', actor_role: 'owner', action: ['user.view', 'content.status', 'flag.set'][i % 3]!, entity_type: 'profile', entity_id: `id-${i}`, reason: i % 3 ? 'Routine check' : null, metadata: {}, created_at: iso(-i / 5) })), cursor, limit), actions: ['user.view', 'content.status', 'flag.set'] };
    case 'admin_flags': return [{ key: 'bhajan_studio', enabled: true, note: 'Mera Bhajan', updated_at: iso(-4) }, { key: 'seva_contact', enabled: true, note: null, updated_at: iso(-10) }, { key: 'push', enabled: false, note: 'Waiting for sender', updated_at: iso(-1) }];
    default: return null;
  }
}
