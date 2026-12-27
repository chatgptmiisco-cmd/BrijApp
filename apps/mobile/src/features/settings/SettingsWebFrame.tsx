import { Bell, ChevronRight, Info, Languages, LayoutGrid, Navigation, Palette, UserPen, Volume2, type LucideIcon } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { WebLink } from '@/web/ui/WebLink';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';

export type SettingsSection = 'overview' | 'profile' | 'language' | 'audio' | 'theme' | 'notifications' | 'location' | 'about';

interface SectionItem {
  readonly key: SettingsSection;
  readonly href: string;
  /** Existing i18n key for the visible label (no new strings needed). */
  readonly label: string;
  readonly icon: LucideIcon;
}

/** The sections every settings page lists, in order. Each one is a real URL that can be opened directly. */
export const SETTINGS_SECTIONS: readonly SectionItem[] = [
  { key: 'overview', href: '/settings', label: 'settings.title', icon: LayoutGrid },
  { key: 'profile', href: '/settings/profile', label: 'profile.editProfile', icon: UserPen },
  { key: 'language', href: '/settings/language', label: 'settings.language.title', icon: Languages },
  { key: 'audio', href: '/settings/audio-language', label: 'ui.audioLanguageTitle', icon: Volume2 },
  { key: 'theme', href: '/settings/theme', label: 'settings.theme.title', icon: Palette },
  { key: 'notifications', href: '/settings/notifications', label: 'notifications.title', icon: Bell },
  { key: 'location', href: '/settings/location-tracking', label: 'presence.title', icon: Navigation },
  { key: 'about', href: '/settings/about', label: 'about.title', icon: Info },
];

/**
 * The one frame every settings page uses on the web: a left list of sections beside the content on desktop, a scrolling strip of
 * section pills above the content on tablet and phone. Each section stays directly addressable by its own URL.
 */
export function SettingsWebFrame({ section, title, lead, children, maxWidth = 1160 }: { section: SettingsSection; title: string; lead?: string; children: ReactNode; maxWidth?: number }) {
  const { t } = useTranslation();
  const { isWide } = useBreakpoint();
  return (
    <WebPage maxWidth={maxWidth} contentStyle={styles.page}>
      <View style={styles.head}>
        <AppText variant="caption" weight="bold" color="primary" style={{ letterSpacing: track(2) }}>
          {t('web.settings.kicker').toUpperCase()}
        </AppText>
        <AppText display variant="headline" color="heading" role="heading" aria-level={1} style={isWide ? styles.titleWide : styles.title}>
          {title}
        </AppText>
        {lead ? (
          <AppText variant="bodyLarge" color="textSecondary" serif style={styles.lead}>
            {lead}
          </AppText>
        ) : null}
      </View>
      <View style={isWide ? styles.rowWide : styles.stack}>
        {isWide ? <SectionList section={section} /> : <SectionStrip section={section} />}
        <View style={styles.content}>{children}</View>
      </View>
    </WebPage>
  );
}

function SectionList({ section }: { section: SettingsSection }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View accessibilityRole="navigation" accessibilityLabel={t('web.settings.sections')} style={[styles.list, { position: 'sticky', top: 16 } as never]}>
      <Panel padding={10} style={styles.listPanel}>
        {SETTINGS_SECTIONS.map((item) => {
          const active = item.key === section;
          const Icon = item.icon;
          return (
            <WebLink
              key={item.key}
              href={item.href}
              {...({ 'aria-current': active ? 'page' : undefined } as object)}
              style={({ hovered, focused }) => [
                styles.listItem,
                { backgroundColor: active ? colors.primarySoft : hovered ? colors.surface : 'transparent' },
                focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: -2 } as never),
              ]}
            >
              <View style={[styles.bar, { backgroundColor: active ? colors.accent : 'transparent' }]} />
              <Icon size={20} color={active ? colors.primary : colors.textSecondary} strokeWidth={active ? 2.4 : 2} />
              <AppText variant="body" weight={active ? 'bold' : 'medium'} color={active ? 'primary' : 'text'} style={styles.flex}>
                {t(item.label)}
              </AppText>
            </WebLink>
          );
        })}
      </Panel>
    </View>
  );
}

function SectionStrip({ section }: { section: SettingsSection }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View accessibilityRole="navigation" accessibilityLabel={t('web.settings.sections')}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {SETTINGS_SECTIONS.map((item) => {
          const active = item.key === section;
          const Icon = item.icon;
          return (
            <WebLink
              key={item.key}
              href={item.href}
              {...({ 'aria-current': active ? 'page' : undefined } as object)}
              style={({ hovered, focused }) => [
                styles.pill,
                { backgroundColor: active ? colors.primarySoft : hovered ? colors.surface : colors.card, borderColor: active ? colors.primary : colors.separator },
                focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
              ]}
            >
              <Icon size={18} color={active ? colors.primary : colors.textSecondary} />
              <AppText variant="small" weight={active ? 'bold' : 'medium'} color={active ? 'primary' : 'text'}>
                {t(item.label)}
              </AppText>
            </WebLink>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** A titled group of rows inside one panel. */
export function SettingsGroup({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Panel padding={8} style={styles.group}>
      <View style={styles.groupHead}>
        <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(1.4) }}>
          {title.toUpperCase()}
        </AppText>
      </View>
      {children}
      {hint ? (
        <AppText variant="small" color="textSecondary" style={styles.groupHint}>
          {hint}
        </AppText>
      ) : null}
    </Panel>
  );
}

/** One settings row. A link when `href` is given, a button when `onPress` is given, otherwise a plain row (with an optional trailing control). */
export function SettingsRow({
  icon: Icon,
  title,
  subtitle,
  value,
  href,
  onPress,
  trailing,
  destructive,
}: {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  value?: string;
  href?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  destructive?: boolean;
}) {
  const { colors } = useTheme();
  const interactive = !!href || !!onPress;
  const tone = destructive ? colors.error : colors.primary;
  const body = (
    <>
      {Icon ? (
        <View style={[styles.rowIcon, { backgroundColor: destructive ? colors.surface : colors.primarySoft }]}>
          <Icon size={20} color={tone} />
        </View>
      ) : null}
      <View style={styles.flex}>
        <AppText variant="body" weight="semibold" style={destructive ? { color: colors.error } : undefined}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="small" color="textSecondary" style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {trailing}
      {interactive && !trailing ? <ChevronRight size={18} color={colors.textSecondary} /> : null}
    </>
  );
  if (!interactive) return <View style={styles.row}>{body}</View>;
  const style = ({ hovered, focused }: { hovered: boolean; focused: boolean }) => [
    styles.row,
    hovered && { backgroundColor: colors.surface },
    focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: -2 } as never),
  ];
  return href ? (
    <WebLink href={href} style={style}>
      {body}
    </WebLink>
  ) : (
    <WebPressable accessibilityRole="button" onPress={onPress} style={style}>
      {body}
    </WebPressable>
  );
}

const styles = StyleSheet.create({
  page: { gap: 28 },
  head: { gap: 6, maxWidth: 760 },
  title: { fontSize: 30, lineHeight: 42 },
  titleWide: { fontSize: 38, lineHeight: 50 },
  lead: { marginTop: 2 },
  rowWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 32 },
  stack: { gap: 20 },
  content: { flex: 1, minWidth: 0, gap: 20 },
  list: { width: 256, flexShrink: 0 },
  listPanel: { gap: 2 },
  listItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingRight: 14, borderRadius: 16, overflow: 'hidden', cursor: 'pointer' as never },
  bar: { width: 4, alignSelf: 'stretch', marginVertical: 8, borderRadius: 2 },
  flex: { flex: 1, minWidth: 0 },
  strip: { gap: 8, paddingVertical: 2 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, cursor: 'pointer' as never },
  group: { overflow: 'hidden' },
  groupHead: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 },
  groupHint: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  value: { maxWidth: 160, textAlign: 'right' },
});
