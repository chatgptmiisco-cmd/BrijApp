import { useRouter, usePathname, useSegments } from 'expo-router';
import { track } from '@/web/ui/tracking';
import { LinearGradient } from 'expo-linear-gradient';
import { Bell, Check, ChevronLeft, ChevronRight, Languages, Menu, Palette, Settings, UserRound, X, type LucideIcon } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FESTIVAL_THEME_IDS, THEME_CHOICES, themes, withAlpha, type ThemeChoice, type ThemeId } from '@mera-braj/design-tokens';
import { LOCALES, type Locale } from '@mera-braj/i18n';
import { ActivityDock } from '@/components/ActivityDock';
import { AppText } from '@/components/AppText';
import { BrijMark } from '@/components/BrijMark';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { useYatraStore } from '@/stores/yatra-store';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useTheme } from '@/theme/ThemeProvider';
import { useBreakpoint, NARROW_MAX } from '@/web/ui/breakpoints';
import { installGlobalCss } from '@/web/ui/global-css';
import { Popover } from '@/web/ui/Popover';
import { WebLink } from '@/web/ui/WebLink';
import { WebPressable } from '@/web/ui/WebPressable';
import { ALL_NAV, MODULE_NAV, PRIMARY_NAV, UTILITY_NAV, isActive, isWideRoute, titleKeyFor, type NavItem } from './nav-items';

const SIDEBAR_OPEN = 244;
const SIDEBAR_RAIL = 76;
const STORE_KEY = 'mera-brij.sidebar-collapsed';


function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * The browser application shell: a desktop sidebar (expanded or an icon rail), a top bar with the
 * page title and the language / theme / notification / profile controls, and a bottom bar plus drawer
 * on phones. It wraps the router's stack, so every existing screen still renders inside it. Screens that
 * are not yet redesigned for wide layouts are held to a readable column instead of stretching.
 */
export function WebShell({ children }: { children: ReactNode }) {
  const segments = useSegments() as string[];
  const pathname = usePathname();
  const first = segments[0];
  const bare = !first || first === '(auth)' || first === '(onboarding)' || first === 'splash';
  const { bp, isMobile } = useBreakpoint();
  const { colors } = useTheme();
  const recording = useYatraStore((s) => !!s.open);
  useEffect(() => installGlobalCss(), []);
  const [userCollapsed, setUserCollapsed] = useState(readCollapsed);
  // The drawer is open for the page it was opened on; navigating elsewhere closes it without an effect.
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawer = drawerPath === pathname;
  const toggle = useCallback(() => {
    setUserCollapsed((v) => {
      try {
        window.localStorage.setItem(STORE_KEY, v ? '0' : '1');
      } catch {
        /* storage blocked: the choice just does not persist */
      }
      return !v;
    });
  }, []);

  if (bare) return <>{children}</>;

  const rail = bp === 'tablet' || userCollapsed;
  const wide = isWideRoute(pathname);
  // The Yatra page shows the live journey itself, so the recording strip would only repeat it.
  const recordingHere = pathname === '/yatra' && recording;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <SkipLink />
      {!isMobile ? <Sidebar collapsed={rail} forced={bp === 'tablet'} onToggle={toggle} pathname={pathname} /> : null}
      <View style={styles.column}>
        <TopBar pathname={pathname} onMenu={() => setDrawerPath(pathname)} />
        <View nativeID="main-content" role="main" tabIndex={-1 as never} style={styles.main}>
          <View style={[styles.page, !wide && { maxWidth: NARROW_MAX, alignSelf: 'center' }]}>{children}</View>
        </View>
        {recordingHere ? null : (
          <View style={styles.dockWrap}>
            <ActivityDock />
          </View>
        )}
        {isMobile ? <BottomNav pathname={pathname} /> : null}
      </View>
      {isMobile && drawer ? <Drawer pathname={pathname} onClose={() => setDrawerPath(null)} /> : null}
    </View>
  );
}

function SkipLink() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="link"
      onPress={() => document.getElementById('main-content')?.focus()}
      style={(({ focused }) => [
        styles.skip,
        { backgroundColor: colors.primary },
        !focused && { opacity: 0, pointerEvents: 'none' },
      ])}
    >
      <AppText variant="small" weight="semibold" color="onPrimary">
        {t('web.skipToContent')}
      </AppText>
    </WebPressable>
  );
}

function useVisible(item: NavItem): boolean {
  // Hooks cannot be conditional, so items without a module flag read 'yatra' and ignore the answer.
  const flag = useModuleEnabled(item.module ?? 'yatra');
  if (item.previewOnly && !previewFeaturesEnabled()) return false;
  return item.module ? flag : true;
}

function NavLink({ item, pathname, collapsed, tone }: { item: NavItem; pathname: string; collapsed: boolean; tone: 'dark' | 'light' }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const visible = useVisible(item);
  if (!visible) return null;
  const active = isActive(item, pathname);
  const Icon = item.icon;
  const light = tone === 'light';
  const fg = light ? (active ? colors.primary : colors.textSecondary) : colors.onHero;
  const label = t(item.label);
  return (
    <WebLink
        href={item.href}
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        {...({ 'aria-current': active ? 'page' : undefined } as object)}
        style={(({ hovered, focused }) => [
          styles.navItem,
          collapsed && styles.navItemRail,
          light
            ? { backgroundColor: active ? colors.primarySoft : hovered ? withAlpha(colors.primary, 0.06) : 'transparent' }
            : (hovered || active) && { backgroundColor: withAlpha(fg, active ? 0.16 : 0.09) },
          focused && { boxShadow: `0 0 0 2px ${colors.accent}` },
          { transitionProperty: 'background-color', transitionDuration: '160ms' },
        ])}
      >
        {active && !light ? <View style={[styles.activeBar, { backgroundColor: colors.accent }]} /> : null}
        <Icon size={20} color={fg} strokeWidth={active ? 2.3 : 1.8} />
        {!collapsed ? (
          <AppText variant="body" weight={active ? 'semibold' : 'medium'} style={{ color: light && !active ? colors.text : fg }} numberOfLines={1}>
            {label}
          </AppText>
        ) : null}
        {active && light && !collapsed ? <View style={[styles.activeDot, { backgroundColor: colors.accent }]} /> : null}
    </WebLink>
  );
}

function Sidebar({ collapsed, forced, onToggle, pathname }: { collapsed: boolean; forced: boolean; onToggle: () => void; pathname: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const Toggle = collapsed ? ChevronRight : ChevronLeft;
  return (
    <View style={[styles.sidebarWrap, { width: collapsed ? SIDEBAR_RAIL : SIDEBAR_OPEN }]}>
    <View style={[styles.sidebar, { backgroundColor: colors.card, borderRightColor: colors.separator }]}>
      <View style={[styles.brand, collapsed && { justifyContent: 'center', paddingHorizontal: 0 }]}>
        <BrijMark size={collapsed ? 40 : 40} />
        {!collapsed ? (
          <AppText display variant="title" color="heading" numberOfLines={1}>
            {t('common.appName')}
          </AppText>
        ) : null}
      </View>
      <ScrollView style={styles.sideScroll} contentContainerStyle={styles.sideScrollContent} role="navigation" aria-label={t('web.mainNavigation')}>
        <View style={styles.group}>
          {PRIMARY_NAV.map((i) => (
            <NavLink key={i.key} item={i} pathname={pathname} collapsed={collapsed} tone="light" />
          ))}
        </View>
        <View style={[styles.divider, { backgroundColor: colors.separator }]} />
        {!collapsed ? (
          <AppText variant="caption" weight="semibold" style={[styles.groupLabel, { color: colors.textSecondary, letterSpacing: track(1.6) }]}>
            {t('web.modulesHeading').toUpperCase()}
          </AppText>
        ) : null}
        <View style={styles.group}>
          {MODULE_NAV.map((i) => (
            <NavLink key={i.key} item={i} pathname={pathname} collapsed={collapsed} tone="light" />
          ))}
        </View>
        <View style={[styles.divider, { backgroundColor: colors.separator }]} />
        <View style={styles.group}>
          {UTILITY_NAV.map((i) => (
            <NavLink key={i.key} item={i} pathname={pathname} collapsed={collapsed} tone="light" />
          ))}
        </View>
      </ScrollView>
    </View>
      {!forced ? (
        <WebPressable
          accessibilityRole="button"
          accessibilityLabel={t(collapsed ? 'web.expandSidebar' : 'web.collapseSidebar')}
          aria-expanded={!collapsed}
          onPress={onToggle}
          style={(({ hovered, focused }) => [
            styles.handle,
            { backgroundColor: hovered ? colors.primary : colors.card, borderColor: hovered ? colors.primary : colors.separator },
            focused && { boxShadow: `0 0 0 3px ${colors.primarySoft}, 0 0 0 5px ${colors.primary}` },
          ])}
        >
          {({ hovered }: { hovered?: boolean }) => <Toggle size={16} strokeWidth={2.4} color={hovered ? colors.onPrimary : colors.textSecondary} />}
        </WebPressable>
      ) : null}
    </View>
  );
}

function BarButton({ icon: Icon, label, onPress, href, active }: { icon: LucideIcon; label: string; onPress?: () => void; href?: string; active?: boolean }) {
  const { colors } = useTheme();
  const props = {
    accessibilityLabel: label,
    style: ({ hovered, focused }: { hovered: boolean; focused: boolean }) => [
      styles.barButton,
      { backgroundColor: hovered || active ? colors.primarySoft : 'transparent' },
      focused && { boxShadow: `0 0 0 2px ${colors.primary}` },
    ],
  };
  const icon = <Icon size={21} color={colors.text} />;
  return href ? (
    <WebLink href={href} {...props}>
      {icon}
    </WebLink>
  ) : (
    <WebPressable accessibilityRole="button" accessibilityState={active === undefined ? undefined : { expanded: active }} onPress={onPress} {...props}>
      {icon}
    </WebPressable>
  );
}

function MenuRow({ selected, onPress, children, label }: { selected: boolean; onPress: () => void; children: ReactNode; label: string }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="menuitem"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={(({ hovered, focused }) => [
        styles.menuRow,
        { backgroundColor: selected ? colors.primarySoft : hovered ? colors.surface : 'transparent' },
        focused && { boxShadow: `0 0 0 2px ${colors.primary}` },
      ])}
    >
      <View style={styles.menuRowBody}>{children}</View>
      {selected ? <Check size={18} color={colors.primary} /> : null}
    </WebPressable>
  );
}

export function LanguageMenu() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const language = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const choose = (l: Locale) => {
    setLanguage(l);
    setOpen(false);
  };
  return (
    <View style={styles.anchor}>
      <BarButton icon={Languages} label={`${t('web.languageMenu')}: ${LANGUAGE_NATIVE_NAMES[language]}`} onPress={() => setOpen((v) => !v)} active={open} />
      <Popover open={open} onClose={() => setOpen(false)} label={t('web.languageMenu')} width={240}>
        {LOCALES.map((l) => (
          <MenuRow key={l} selected={l === language} onPress={() => choose(l)} label={LANGUAGE_NATIVE_NAMES[l]}>
            <AppText variant="bodyLarge" weight="semibold" style={{ color: colors.text }}>
              {LANGUAGE_NATIVE_NAMES[l]}
            </AppText>
          </MenuRow>
        ))}
      </Popover>
    </View>
  );
}

function swatch(choice: ThemeChoice): readonly string[] {
  if (choice === 'system') return [themes.vrindavan.colors.background, themes.shyam.colors.background];
  if (choice === 'festival') return FESTIVAL_THEME_IDS.slice(0, 3).map((id) => themes[id as ThemeId].colors.primary);
  const th = themes[choice];
  return [th.colors.background, th.colors.primary];
}

export function ThemeMenu() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const choice = usePreferencesStore((s) => s.themeChoice);
  const setChoice = usePreferencesStore((s) => s.setThemeChoice);
  const items = useMemo(() => THEME_CHOICES, []);
  return (
    <View style={styles.anchor}>
      <BarButton icon={Palette} label={`${t('web.themeMenu')}: ${t(`settings.theme.${choice}`)}`} onPress={() => setOpen((v) => !v)} active={open} />
      <Popover open={open} onClose={() => setOpen(false)} label={t('web.themeMenu')} width={300}>
        <ScrollView style={{ maxHeight: 420 }}>
          {items.map((c) => (
            <MenuRow key={c} selected={c === choice} onPress={() => setChoice(c)} label={t(`settings.theme.${c}`)}>
              <View style={styles.swatchRow}>
                {swatch(c).map((s, i) => (
                  <View key={i} style={[styles.swatch, { backgroundColor: s, borderColor: colors.border, marginLeft: i ? -8 : 0 }]} />
                ))}
              </View>
              <AppText variant="body" weight="semibold" style={{ color: colors.text, flexShrink: 1 }} numberOfLines={1}>
                {t(`settings.theme.${c}`)}
              </AppText>
            </MenuRow>
          ))}
        </ScrollView>
      </Popover>
    </View>
  );
}

function ProfileMenu() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const go = (href: string) => {
    setOpen(false);
    router.navigate(href as never);
  };
  const rows: { href: string; label: string; icon: LucideIcon }[] = [
    { href: '/profile', label: t('nav.profile'), icon: UserRound },
    { href: '/notifications', label: t('notifications.title'), icon: Bell },
    { href: '/settings', label: t('settings.title'), icon: Settings },
  ];
  return (
    <View style={styles.anchor}>
      <BarButton icon={UserRound} label={t('nav.profile')} onPress={() => setOpen((v) => !v)} active={open} />
      <Popover open={open} onClose={() => setOpen(false)} label={t('nav.profile')} width={240}>
        {rows.map((r) => (
          <MenuRow key={r.href} selected={false} onPress={() => go(r.href)} label={r.label}>
            <r.icon size={20} color={colors.primary} />
            <AppText variant="bodyLarge" weight="semibold" style={{ color: colors.text }}>
              {r.label}
            </AppText>
          </MenuRow>
        ))}
      </Popover>
    </View>
  );
}

function TopBar({ pathname, onMenu }: { pathname: string; onMenu: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { isMobile } = useBreakpoint();
  const title = t(titleKeyFor(pathname));
  useEffect(() => {
    if (typeof document !== 'undefined') document.title = `${title} · ${t('common.appName')}`;
  }, [title, t]);
  return (
    <View style={[styles.topBar, isMobile && styles.topBarMobile, { borderBottomColor: colors.separator, backgroundColor: withAlpha(colors.background, 0.92) }]}>
      {isMobile ? <BarButton icon={Menu} label={t('web.openMenu')} onPress={onMenu} /> : null}
      <View style={styles.titleBlock}>
        {!isMobile ? (
          <AppText variant="caption" weight="semibold" style={{ color: colors.accent, letterSpacing: track(1.6) }}>
            {t('common.appName').toUpperCase()}
          </AppText>
        ) : null}
        <AppText display variant={isMobile ? 'subtitle' : 'title'} color="heading" numberOfLines={isMobile ? 2 : 1} role="heading" aria-level={1}>
          {title}
        </AppText>
      </View>
      <View style={styles.barActions}>
        <ThemeMenu />
        <LanguageMenu />
        <BarButton icon={Bell} label={t('notifications.title')} href="/notifications" />
        <ProfileMenu />
      </View>
    </View>
  );
}

function BottomNav({ pathname }: { pathname: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View role="navigation" aria-label={t('web.mainNavigation')} style={[styles.bottomNav, { backgroundColor: colors.card, borderTopColor: colors.separator }]}>
      {PRIMARY_NAV.map((item) => (
        <BottomItem key={item.key} item={item} pathname={pathname} />
      ))}
    </View>
  );
}

function BottomItem({ item, pathname }: { item: NavItem; pathname: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const visible = useVisible(item);
  if (!visible) return null;
  const active = isActive(item, pathname);
  const Icon = item.icon;
  return (
    <WebLink
        href={item.href}
        accessibilityLabel={t(item.label)}
        accessibilityState={{ selected: active }}
        {...({ 'aria-current': active ? 'page' : undefined } as object)}
        style={(({ focused }) => [styles.bottomItem, focused && { boxShadow: `inset 0 0 0 2px ${colors.primary}` }])}
      >
        <View style={[styles.bottomPill, active && { backgroundColor: colors.primarySoft }]}>
          <Icon size={22} color={active ? colors.primary : colors.textSecondary} strokeWidth={active ? 2.4 : 1.9} />
        </View>
        <AppText variant="nav" weight={active ? 'semibold' : 'medium'} style={{ color: active ? colors.primary : colors.textSecondary }} numberOfLines={1}>
          {t(item.label)}
        </AppText>
    </WebLink>
  );
}

function Drawer({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <View style={styles.drawerRoot}>
      <WebPressable accessibilityRole="button" accessibilityLabel={t('web.closeMenu')} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
      <View role="dialog" aria-label={t('web.mainNavigation')} style={styles.drawer}>
        <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.drawerHead}>
          <BrijMark size={44} />
          <AppText display variant="title" style={{ color: colors.onHero, flex: 1 }}>
            {t('common.appName')}
          </AppText>
          <WebPressable accessibilityRole="button" accessibilityLabel={t('web.closeMenu')} onPress={onClose} style={styles.drawerClose}>
            <X size={22} color={colors.onHero} />
          </WebPressable>
        </View>
        <ScrollView contentContainerStyle={styles.sideScrollContent}>
          {[...PRIMARY_NAV, ...MODULE_NAV, ...UTILITY_NAV].map((i) => (
            <NavLink key={i.key} item={i} pathname={pathname} collapsed={false} tone="dark" />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

// Referenced so the nav table stays the single source for titles in tests and tooling.
void ALL_NAV;

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  column: { flex: 1, minWidth: 0 },
  main: { flex: 1, minHeight: 0, overflow: 'hidden', outlineStyle: 'none' as never },
  page: { flex: 1, width: '100%', minHeight: 0 },
  dockWrap: { alignSelf: 'center', width: '100%', maxWidth: 760 },
  skip: { position: 'absolute', top: 10, left: 10, zIndex: 100, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  sidebar: { height: '100%' as never, overflow: 'hidden', paddingBottom: 14, borderRightWidth: StyleSheet.hairlineWidth },
  sidebarWrap: { height: '100%' as never, flexShrink: 0, position: 'relative', zIndex: 30, transitionProperty: 'width', transitionDuration: '220ms' as never },
  handle: { position: 'absolute', top: 30, right: -14, width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(60,20,20,0.16)' as never, transitionProperty: 'background-color, border-color', transitionDuration: '140ms' as never },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, minHeight: 72 },
  sideScroll: { flex: 1 },
  sideScrollContent: { paddingHorizontal: 12, paddingBottom: 12 },
  group: { gap: 2 },
  groupLabel: { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 12, marginHorizontal: 6 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 42, paddingHorizontal: 12, borderRadius: 12, position: 'relative' },
  activeDot: { marginLeft: 'auto', width: 6, height: 6, borderRadius: 3 },
  navItemRail: { justifyContent: 'center', paddingHorizontal: 0 },
  activeBar: { position: 'absolute', left: -14, top: 11, bottom: 11, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  collapse: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 42, marginHorizontal: 14, paddingHorizontal: 12, borderRadius: 12 },
  topBar: { position: 'relative', zIndex: 20, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 28, borderBottomWidth: StyleSheet.hairlineWidth },
  topBarMobile: { paddingHorizontal: 10, gap: 6 },
  titleBlock: { flex: 1, minWidth: 0 },
  barActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  anchor: { position: 'relative' },
  barButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 12, borderRadius: 12 },
  menuRowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  swatchRow: { flexDirection: 'row', alignItems: 'center' },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 1 },
  bottomNav: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6, paddingBottom: 8 },
  bottomItem: { flex: 1, alignItems: 'center', gap: 2, minHeight: 54 },
  bottomPill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  drawerRoot: { position: 'fixed' as never, top: 0, left: 0, right: 0, bottom: 0, zIndex: 60 } as ViewStyle,
  drawer: { width: 300, maxWidth: '86%', height: '100%', overflow: 'hidden' },
  drawerHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20 },
  drawerClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
