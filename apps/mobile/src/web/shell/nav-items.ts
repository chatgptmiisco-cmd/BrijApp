import { Bell, Compass, Flower2, Footprints, Headphones, HeartHandshake, House, Music2, Settings, Stamp, UserRound, Users, type LucideIcon } from 'lucide-react-native';
import { type ModuleId } from '@mera-braj/domain';

export interface NavItem {
  readonly key: string;
  readonly href: string;
  /** i18n key for the visible label. */
  readonly label: string;
  readonly icon: LucideIcon;
  /** Optional module flag: the item is hidden when the server turns this module off. */
  readonly module?: ModuleId;
  /** Hidden on production web: the module needs native capabilities (recording, on-device engine) the browser does not have. */
  readonly previewOnly?: boolean;
  /** Path prefixes that mark the item active. */
  readonly match: readonly string[];
}

/** The five tabs of the native app, in the same order. */
export const PRIMARY_NAV: readonly NavItem[] = [
  { key: 'home', href: '/home', label: 'nav.home', icon: House, match: ['/home', '/'] },
  { key: 'explore', href: '/explore', label: 'nav.explore', icon: Compass, match: ['/explore', '/brij-towns', '/town', '/temple', '/event', '/nearby'] },
  { key: 'yatra', href: '/yatra', label: 'nav.yatra', icon: Footprints, module: 'yatra', match: ['/yatra', '/journey'] },
  { key: 'parivar', href: '/parivar', label: 'nav.parivar', icon: Users, module: 'parivar', match: ['/parivar', '/community'] },
  { key: 'profile', href: '/profile', label: 'nav.profile', icon: UserRound, match: ['/profile'] },
];

/** Modules that the native app reaches from Home. */
export const MODULE_NAV: readonly NavItem[] = [
  { key: 'shravan', href: '/shravan', label: 'modules.shravan.name', icon: Headphones, module: 'shravan', match: ['/shravan', '/bhakti'] },
  { key: 'passport', href: '/passport', label: 'modules.passport.name', icon: Stamp, module: 'passport', match: ['/passport'] },
  { key: 'sankalp', href: '/sankalp', label: 'modules.sankalp.name', icon: Flower2, module: 'sankalp', match: ['/sankalp'] },
  { key: 'seva', href: '/seva', label: 'modules.seva.name', icon: HeartHandshake, module: 'seva', match: ['/seva'] },
  { key: 'bhajan', href: '/bhajan', label: 'bhajan.title', icon: Music2, previewOnly: true, match: ['/bhajan'] },
];

export const UTILITY_NAV: readonly NavItem[] = [
  { key: 'notifications', href: '/notifications', label: 'notifications.title', icon: Bell, match: ['/notifications'] },
  { key: 'settings', href: '/settings', label: 'settings.title', icon: Settings, match: ['/settings'] },
];

export const ALL_NAV = [...PRIMARY_NAV, ...MODULE_NAV, ...UTILITY_NAV];

export function isActive(item: NavItem, pathname: string): boolean {
  return item.match.some((m) => (m === '/' ? pathname === '/' : pathname === m || pathname.startsWith(`${m}/`)));
}

/** Title for the top bar: the nav item the path belongs to, else the app name. */
export function titleKeyFor(pathname: string): string {
  const item = ALL_NAV.find((n) => isActive(n, pathname));
  return item?.label ?? 'common.appName';
}

/**
 * Layout registry. A route listed here has a web screen that manages its own width (a full-width page, a master-detail
 * frame, a map workspace). Every other route is held to a readable column. Add a prefix when its screens are delivered.
 */
const WIDE_PREFIXES: readonly string[] = ['/home', '/yatra', '/journey', '/passport', '/sankalp', '/shravan', '/bhakti', '/parivar', '/community', '/seva', '/settings', '/notifications', '/explore', '/brij-towns', '/town', '/temple', '/nearby', '/event', '/profile'];

/** Routes under a wide prefix that still use the phone layout (closed or developer-only screens): they stay in the readable column. */
const NARROW_EXCEPTIONS: readonly string[] = ['/settings/atlas', '/settings/content', '/settings/content-list', '/settings/content-edit', '/settings/diagnostics'];

export function isWideRoute(pathname: string): boolean {
  if (pathname === '/') return true;
  if (NARROW_EXCEPTIONS.includes(pathname)) return false;
  return WIDE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
