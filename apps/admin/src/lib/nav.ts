import { Activity, BellRing, BookHeart, BookOpenText, Bot, Compass, FileClock, Flag, Gauge, HandHeart, Layers, LayoutDashboard, LineChart, MapPinned, Mic2, Shapes, Settings, ShieldCheck, Sparkles, Stamp, Target, Users, UsersRound, type LucideIcon } from 'lucide-react';

export interface NavItem { to: string; label: string; icon: LucideIcon; keywords?: string }
export interface NavGroup { label: string; items: NavItem[] }
export const NAV: NavGroup[] = [
  { label: 'Overview', items: [{ to: '/', label: 'Command Centre', icon: LayoutDashboard, keywords: 'dashboard home overview' }] },
  { label: 'People', items: [
    { to: '/users', label: 'Users & Community', icon: Users, keywords: 'accounts people profiles' },
    { to: '/moderation', label: 'Feedback & Moderation', icon: ShieldCheck, keywords: 'reports review queue flagged' },
  ] },
  { label: 'Analytics', items: [
    { to: '/analytics', label: 'Engagement', icon: LineChart, keywords: 'dau mau sessions screens' },
    { to: '/analytics/retention', label: 'Retention', icon: Layers, keywords: 'cohort churn' },
    { to: '/analytics/funnels', label: 'Funnels', icon: Activity, keywords: 'conversion journey drop off' },
    { to: '/analytics/coverage', label: 'Tracking coverage', icon: Gauge, keywords: 'events instrumentation' },
  ] },
  { label: 'Modules', items: [
    { to: '/places', label: 'Yatra & Places', icon: MapPinned, keywords: 'atlas temples kund ghat' },
    { to: '/shravan', label: 'Brij Shravan', icon: BookOpenText, keywords: 'stories audio' },
    { to: '/bhakti', label: 'Bhakti Sangrah', icon: BookHeart, keywords: 'bhajan aarti compositions' },
    { to: '/jaap', label: 'Naam Jaap', icon: Sparkles, keywords: 'chant mala' },
    { to: '/bhajan', label: 'Mera Bhajan', icon: Mic2, keywords: 'studio generation jobs' },
    { to: '/seva', label: 'My Seva', icon: HandHeart, keywords: 'ngo organisations' },
    { to: '/parivar', label: 'Mera Braj Parivar', icon: UsersRound, keywords: 'community' },
    { to: '/passport', label: 'Yatra Passport', icon: Stamp, keywords: 'stamps achievements' },
    { to: '/sankalp', label: 'Mera Sankalp', icon: Target, keywords: 'goals vows' },
  ] },
  { label: 'Operate', items: [
    { to: '/content', label: 'Content Operations', icon: Compass, keywords: 'translations quality drafts publish' },
    { to: '/notifications', label: 'Notifications', icon: BellRing, keywords: 'push announcements' },
    { to: '/health', label: 'System Health', icon: Bot, keywords: 'database storage errors incidents' },
  ] },
  { label: 'App Management', items: [
    { to: '/app-icons', label: 'App Icon Studio', icon: Shapes, keywords: 'launcher icon festival schedule branding home screen' },
  ] },
  { label: 'Administration', items: [
    { to: '/team', label: 'Team & Roles', icon: ShieldCheck, keywords: 'admins permissions' },
    { to: '/flags', label: 'Feature flags', icon: Flag, keywords: 'switches toggles' },
    { to: '/audit', label: 'Audit trail', icon: FileClock, keywords: 'log history' },
    { to: '/settings', label: 'Settings', icon: Settings, keywords: 'theme retention preferences' },
  ] },
];
export const ALL_ITEMS: (NavItem & { group: string })[] = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));
export function crumbs(pathname: string): { group: string; label: string } | null {
  const hit = [...ALL_ITEMS].sort((a, b) => b.to.length - a.to.length).find((i) => (i.to === '/' ? pathname === '/' : pathname === i.to || pathname.startsWith(`${i.to}/`)));
  return hit ? { group: hit.group, label: hit.label } : null;
}

