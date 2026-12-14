import { Image } from 'expo-image';
import {
  Building2, Check, HeartHandshake, Home, Leaf, MapPin, PawPrint, Stethoscope, Utensils, GraduationCap, Baby, Accessibility,
  Users, Flower2, Wheat, LifeBuoy, Droplets, Landmark, Sprout, type LucideIcon,
} from 'lucide-react-native';
import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
  return (
    <StatusPill
      label={t(`seva.status.${status}`)}
      tone={status === 'verified' ? 'success' : status === 'pending' ? 'warning' : 'neutral'}
    />
  );
}

export function CategoryTag({ id }: { id: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: colors.primarySoft }]}>
      <AppText variant="caption" weight="medium" color="primary" numberOfLines={1} maxScale={1.3}>
        {t(`seva.cat.${id}`, { defaultValue: t('seva.cat.other') })}
      </AppText>
    </View>
  );
}

export function Logo({ org, size = 56 }: { org: Pick<OrgCard, 'logoUrl' | 'categories' | 'name'>; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: size / 4, backgroundColor: colors.primarySoft }]}>
      {org.logoUrl ? (
        <Image source={{ uri: org.logoUrl }} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
      ) : (
        createElement(iconForCategories(org.categories), { size: size * 0.46, color: colors.primary, strokeWidth: 1.8 })
      )}
    </View>
  );
}

/** One directory card: logo or category icon, name, short description, location, categories, verification, View details. */
export function OrgCardView({ org, onOpen }: { org: OrgCard; onOpen: () => void }) {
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
      <View style={styles.cardTop}>
        <Logo org={org} />
        <View style={styles.cardText}>
          <AppText variant="body" display weight="semibold" color="heading" numberOfLines={2}>
            {org.name}
          </AppText>
          {place !== '' ? (
            <View style={styles.placeRow}>
              <MapPin size={14} color={colors.textSecondary} />
              <AppText variant="small" color="textSecondary" numberOfLines={1} style={styles.flex}>
                {place}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
      {org.description ? (
        <AppText variant="small" color="textSecondary" numberOfLines={2}>
          {org.description}
        </AppText>
      ) : null}
      <View style={styles.tags}>
        <StatusBadge status={org.status} />
        {org.categories.slice(0, 3).map((c) => (
          <CategoryTag key={c} id={c} />
        ))}
      </View>
      <View style={styles.cardFoot}>
        <AppText variant="small" weight="semibold" color="primary">
          {t('seva.viewDetails')}
        </AppText>
      </View>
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
  card: { borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm, borderWidth: StyleSheet.hairlineWidth },
  cardTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  cardText: { flex: 1, gap: 2 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  cardFoot: { alignItems: 'flex-end', minHeight: 24, justifyContent: 'center' },
});
