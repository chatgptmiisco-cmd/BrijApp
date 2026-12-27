import { Image } from 'expo-image';
import {
  Building2, Check, ChevronLeft, ChevronRight, HeartHandshake, Home, Leaf, MapPin, PawPrint, Stethoscope, Utensils, GraduationCap, Baby, Accessibility,
  Users, Flower2, Wheat, LifeBuoy, Droplets, Landmark, Sprout, ShieldCheck, type LucideIcon,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { createElement, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { useTheme } from '@/theme/ThemeProvider';
import { searchOrgs } from './seva-api';
import {
  locationLine, PAGE_SIZE, type OrgCard, type OrgStatus, type SearchFilters,
} from './seva-logic';

export const CATEGORY_ICON: Readonly<Record<string, LucideIcon>> = {
  gau_seva: PawPrint, animal_welfare: PawPrint, education: GraduationCap, healthcare: Stethoscope, food: Utensils, elderly: Users,
  child: Baby, disability: Accessibility, environment: Leaf, women: Flower2, religious: Landmark, rural: Wheat, disaster: LifeBuoy,
  homeless: Home, water: Droplets, culture: Sprout, other: HeartHandshake,
};
export const iconForCategories = (cats: readonly string[]): LucideIcon => CATEGORY_ICON[cats[0] ?? ''] ?? Building2;

/** Publicly Listed / Verification Pending / Verified. "Listed" never reads as verified. */
export function StatusBadge({ status }: { status: OrgStatus }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (status !== 'listed') return <StatusPill label={t(`seva.status.${status}`)} tone={status === 'verified' ? 'success' : 'warning'} />;
  return (
    <View style={[styles.listed, { backgroundColor: colors.accentSoft }]}>
      <ShieldCheck size={14} color={colors.text} />
      <AppText variant="caption" weight="medium" numberOfLines={1} maxScale={1.3}>
        {t('seva.status.listed')}
      </AppText>
    </View>
  );
}

export function CategoryTag({ id, strong = false }: { id: string; strong?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: strong ? colors.primarySoft : colors.accentSoft }]}>
      <AppText variant="caption" weight="medium" color={strong ? 'primary' : 'text'} numberOfLines={1} maxScale={1.3}>
        {t(`seva.cat.${id}`, { defaultValue: t('seva.cat.other') })}
      </AppText>
    </View>
  );
}

/** Round back button with the page title (and an optional one-line subtitle), as in the My Seva designs. */
export function SevaHeader({ title, subtitle, path, trailing }: { title: string; subtitle?: string; path?: string; trailing?: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/' as never));
  return (
    <View style={styles.header}>
      <PressableScale onPress={back} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={4} style={[styles.back, { backgroundColor: colors.primarySoft }]}>
        <ChevronLeft size={22} color={colors.text} strokeWidth={2} />
      </PressableScale>
      <View style={styles.flex}>
        {path ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {path}
          </AppText>
        ) : null}
        <AppText variant="title" display color="heading" accessibilityRole="header" numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

export function Logo({ org, size = 56 }: { org: Pick<OrgCard, 'logoUrl' | 'categories' | 'name'>; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: Math.round(size * 0.28), backgroundColor: colors.primarySoft }]}>
      {org.logoUrl ? (
        <Image source={{ uri: org.logoUrl }} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
      ) : (
        createElement(iconForCategories(org.categories), { size: size * 0.46, color: colors.primary, strokeWidth: 1.8 })
      )}
    </View>
  );
}

/** One compact directory row: logo or category icon, name, location, category tags and a chevron. */
export function OrgCardView({ org, onOpen, wrapPlace = false }: { org: OrgCard; onOpen: () => void; wrapPlace?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const place = locationLine(org);
  return (
    <PressableScale
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={[org.name, place, t(`seva.status.${org.status}`)].filter(Boolean).join(', ')}
      accessibilityHint={t('seva.viewDetails')}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}
    >
      <Logo org={org} size={52} />
      <View style={styles.cardText}>
        <AppText variant="body" display={false} weight="medium" color="heading" numberOfLines={2}>
          {org.name}
        </AppText>
        {place !== '' ? (
          <View style={styles.placeRow}>
            <MapPin size={13} color={colors.textSecondary} />
            <AppText variant="small" color="textSecondary" numberOfLines={wrapPlace ? 2 : 1} style={styles.flex}>
              {place}
            </AppText>
          </View>
        ) : null}
        {org.status !== 'listed' || org.categories.length > 0 ? (
          <View style={styles.tags}>
            {org.status !== 'listed' ? <StatusBadge status={org.status} /> : null}
            {org.categories.slice(0, 3).map((c) => (
              <CategoryTag key={c} id={c} />
            ))}
          </View>
        ) : null}
      </View>
      <ChevronRight size={18} color={colors.text} />
    </PressableScale>
  );
}

/** Outlined pill button used on the My Seva pages (contact actions, "See all in ...", claim, report). */
export function OutlineButton({
  label, onPress, icon, tone = 'primary', ring = 'soft', height = 48, style,
}: {
  label: string; onPress: () => void; icon?: ReactNode; tone?: 'primary' | 'muted'; ring?: 'soft' | 'primary'; height?: number; style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      feedback
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.outline, { minHeight: height, borderColor: ring === 'primary' ? colors.primary : colors.border, backgroundColor: ring === 'primary' ? 'transparent' : colors.card }, style]}
    >
      {icon}
      <AppText variant="small" weight="medium" color={tone === 'primary' ? 'primary' : 'textSecondary'} align="center" numberOfLines={2} maxScale={1.2}>
        {label}
      </AppText>
    </PressableScale>
  );
}

export function Check16({ on }: { on: boolean }) {
  const { colors } = useTheme();
  return on ? <Check size={16} color={colors.primary} strokeWidth={2.6} /> : null;
}

/* ---------------------------------------------------------------- paged list hook */

export interface OrgListState {
  items: OrgCard[];
  loading: boolean;
  loadingMore: boolean;
  error: 'network' | 'unavailable' | null;
  done: boolean;
  loadMore: () => void;
  reload: () => void;
}

/** Incremental loading: the first page on filter change (search text is debounced), then "Show more" pages. Stale answers are dropped. */
export function useOrgList(filters: SearchFilters, limit: number = PAGE_SIZE, enabled = true): OrgListState {
  const [items, setItems] = useState<OrgCard[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<OrgListState['error']>(null);
  const [done, setDone] = useState(false);
  const ticket = useRef(0);
  const key = JSON.stringify(filters);

  const run = useCallback(
    async (offset: number) => {
      const mine = ++ticket.current;
      if (offset === 0) setLoading(true);
      else setLoadingMore(true);
      const res = await searchOrgs(JSON.parse(key) as SearchFilters, offset, limit);
      if (mine !== ticket.current) return;
      if (res.ok) {
        setError(null);
        setItems((prev) => (offset === 0 ? res.data : [...prev, ...res.data.filter((n) => !prev.some((p) => p.id === n.id))]));
        setDone(res.data.length < limit);
      } else {
        setError(res.reason === 'unavailable' ? 'unavailable' : 'network');
        if (offset === 0) setItems([]);
      }
      setLoading(false);
      setLoadingMore(false);
    },
    [key, limit],
  );

  useEffect(() => {
    if (!enabled) return undefined;
    const h = setTimeout(() => void run(0), 300);
    return () => clearTimeout(h);
  }, [run, enabled]);

  return {
    items, loading, loadingMore, error, done,
    loadMore: () => { if (!loading && !loadingMore && !done) void run(items.length); },
    reload: () => void run(0),
  };
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tag: { paddingHorizontal: 10, minHeight: 26, borderRadius: radius.pill, justifyContent: 'center' },
  logo: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 12, paddingRight: 10, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth },
  cardText: { flex: 1, gap: 5, minWidth: 0 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  listed: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28, paddingHorizontal: 11, borderRadius: radius.pill },
  outline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 1.5 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.sm },
  back: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
