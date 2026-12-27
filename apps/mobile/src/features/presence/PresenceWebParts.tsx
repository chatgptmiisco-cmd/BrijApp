import { ChevronRight, Heart, type LucideIcon } from 'lucide-react-native';
import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { TownArt } from '@/components/TownArt';
import { templeName, townName, type BrijTown, type Temple } from '@/core/presence/braj-towns';
import { placeArt } from '@/core/presence/place-art';
import { useTheme } from '@/theme/ThemeProvider';
import { ImageCard } from '@/web/ui/ImageCard';
import { Panel } from '@/web/ui/Panel';
import { TownPicture } from '@/web/ui/TownPicture';
import { WebLink } from '@/web/ui/WebLink';
import { WebPressable } from '@/web/ui/WebPressable';
import { track } from '@/web/ui/tracking';
import { stateLabel } from './town-ui';

/** Where a town page lives (the same route the phone screens push). */
export function townHref(id: string): string {
  return `/town?id=${encodeURIComponent(id)}`;
}

export function templeHref(townId: string, nameEn: string): string {
  return `/temple?town=${encodeURIComponent(townId)}&name=${encodeURIComponent(nameEn)}`;
}

/** Breadcrumb trail: every item but the last is a real link. */
export function Crumbs({ items, label }: { items: readonly { label: string; href?: string }[]; label: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={label} {...({ role: 'navigation' } as object)} style={styles.crumbs}>
      {items.map((item, i) => (
        <Fragment key={`${item.label}-${i}`}>
          {i > 0 ? <ChevronRight size={14} color={colors.textSecondary} /> : null}
          {item.href ? (
            <WebLink
              href={item.href}
              style={({ hovered, focused }) => [styles.crumb, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}` } as never)]}
            >
              <AppText variant="small" weight="semibold" color="primary">
                {item.label}
              </AppText>
            </WebLink>
          ) : (
            <AppText variant="small" color="textSecondary" numberOfLines={1} accessibilityRole="text" {...({ 'aria-current': 'page' } as object)} style={styles.crumbCurrent}>
              {item.label}
            </AppText>
          )}
        </Fragment>
      ))}
    </View>
  );
}

/** A row of pill filters (one selected). Pills wrap; no horizontal scrolling. */
export function Pills<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={label} {...({ role: 'group' } as object)} style={styles.pills}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <WebPressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            {...({ 'aria-pressed': on } as object)}
            onPress={() => onChange(o.value)}
            style={({ hovered, focused }) => [
              styles.pill,
              { backgroundColor: on ? colors.primary : hovered ? colors.border : colors.primarySoft },
              { transitionProperty: 'background-color', transitionDuration: '140ms' } as never,
              focused && ({ outline: `2px solid ${colors.accent}`, outlineOffset: 2 } as never),
            ]}
          >
            <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.text }}>
              {o.label}
            </AppText>
            {o.count !== undefined ? (
              <AppText variant="caption" style={{ color: on ? colors.onPrimary : colors.textSecondary }}>
                {o.count}
              </AppText>
            ) : null}
          </WebPressable>
        );
      })}
    </View>
  );
}

/** Image card for a town. */
export function TownCard({ town, height = 240, here, onPress }: { town: BrijTown; height?: number; here?: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const name = townName(town, language);
  return (
    <ImageCard
      background={<TownPicture town={town} />}
      title={name}
      eyebrow={stateLabel(t, town.state)}
      meta={town.temples.length > 0 ? t('web.templesListed', { count: town.temples.length }) : t('presence.notAddedYet')}
      height={height}
      accessibilityLabel={`${t('web.openTown', { name })}${here ? `, ${t('presence.youAreHere')}` : ''}`}
      onPress={onPress}
      badge={
        here ? (
          <View style={[styles.here, { backgroundColor: colors.card }]}>
            <View style={styles.hereDot} />
            <AppText variant="caption" weight="bold" color="heading">
              {t('presence.youAreHere')}
            </AppText>
          </View>
        ) : undefined
      }
    />
  );
}

/** Image card for a place (a painted scene, never a photograph of the place). */
export function PlaceCard({ temple, town, height = 200, onPress }: { temple: Temple; town?: BrijTown; height?: number; onPress: () => void }) {
  const { language } = useTheme();
  const name = templeName(temple, language);
  return (
    <ImageCard
      background={<TownArt art={placeArt(temple.en)} style={StyleSheet.absoluteFill} />}
      title={name}
      eyebrow={town ? townName(town, language) : undefined}
      height={height}
      accessibilityLabel={name}
      onPress={onPress}
    />
  );
}

/** A tappable list row: icon disc, title, one line, chevron. Used for links and place lists. */
export function LinkRow({
  icon: Icon,
  title,
  subtitle,
  value,
  onPress,
  href,
  trailing,
  art,
}: {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  href?: string;
  trailing?: ReactNode;
  art?: ReactNode;
}) {
  const { colors } = useTheme();
  const body = ({ hovered, focused }: { hovered: boolean; focused: boolean }) => [
    styles.row,
    { backgroundColor: hovered ? colors.primarySoft : 'transparent' },
    { transitionProperty: 'background-color', transitionDuration: '140ms' } as never,
    focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: -2 } as never),
  ];
  const inner = (
    <>
      {art ? (
        <View style={styles.rowArt}>{art}</View>
      ) : Icon ? (
        <View style={[styles.rowDisc, { backgroundColor: colors.primarySoft }]}>
          <Icon size={20} color={colors.primary} />
        </View>
      ) : null}
      <View style={styles.rowText}>
        <AppText variant="body" weight="semibold" color="heading">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="small" color="textSecondary">
          {value}
        </AppText>
      ) : null}
      {trailing}
      <ChevronRight size={18} color={colors.textSecondary} />
    </>
  );
  if (href) {
    return (
      <WebLink href={href} accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title} style={body}>
        {inner}
      </WebLink>
    );
  }
  return (
    <WebPressable accessibilityRole="button" accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title} onPress={onPress} style={body}>
      {inner}
    </WebPressable>
  );
}

/** Heart toggle for a saved place (the same favourites list the phone keeps). */
export function SaveButton({ saved, onToggle, name }: { saved: boolean; onToggle: () => void; name: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityLabel={`${t(saved ? 'presence.saveOff' : 'presence.saveOn')}: ${name}`}
      accessibilityState={{ selected: saved }}
      {...({ 'aria-pressed': saved } as object)}
      onPress={onToggle}
      style={({ hovered, focused }) => [
        styles.heart,
        { backgroundColor: hovered ? colors.border : colors.primarySoft },
        focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
      ]}
    >
      <Heart size={17} color={colors.primary} fill={saved ? colors.primary : 'transparent'} strokeWidth={2} />
    </WebPressable>
  );
}

/** A titled side or content panel. */
export function InfoPanel({ title, children, padding = 24 }: { title?: string; children: ReactNode; padding?: number }) {
  const { colors } = useTheme();
  return (
    <Panel padding={padding} style={styles.info}>
      {title ? (
        <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }} accessibilityRole="header" {...({ 'aria-level': 3 } as object)}>
          {title.toUpperCase()}
        </AppText>
      ) : null}
      {children}
    </Panel>
  );
}

/** Label and value, one per line, for fact lists. */
export function Fact({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.fact, { borderBottomColor: colors.separator }]}>
      <AppText variant="small" color="textSecondary" style={styles.factLabel}>
        {label}
      </AppText>
      <AppText variant="body" weight="semibold" color="heading" style={styles.factValue}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  crumbs: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  crumb: { minHeight: 32, paddingHorizontal: 8, borderRadius: 8, justifyContent: 'center', cursor: 'pointer' as never },
  crumbCurrent: { paddingHorizontal: 8, flexShrink: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: 999, cursor: 'pointer' as never },
  here: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  hereDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2C6253' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, cursor: 'pointer' as never },
  rowDisc: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  rowArt: { width: 64, height: 52, borderRadius: 12, overflow: 'hidden' },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  heart: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' as never },
  info: { gap: 14 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, flexWrap: 'wrap' },
  factLabel: { flexShrink: 0 },
  factValue: { flexShrink: 1, textAlign: 'right' },
});
