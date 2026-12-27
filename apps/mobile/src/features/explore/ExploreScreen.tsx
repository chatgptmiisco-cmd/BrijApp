import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Calendar, Compass, Headphones, HeartHandshake, Landmark, Route, SlidersHorizontal, Users, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { mix, screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { TitleBadge } from '@/components/TitleBadge';
import { FilterChips, SearchField } from '@/components/discovery';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState } from '@/components/States';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { ExploreTownSections, matchingTowns } from '@/features/presence/ExploreTowns';
import { BRIJ_STATES, type BrijState } from '@/core/presence/braj-towns';
import { stateLabel } from '@/features/presence/town-ui';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';

interface Category {
  readonly key: string;
  readonly icon: LucideIcon;
  readonly labelKey: string;
  readonly href: string;
}

// Routes opens Yatra (where a route is walked and recorded); there is no separate list of routes yet.
export const CATEGORIES: readonly Category[] = [
  { key: 'places', icon: Landmark, labelKey: 'ui.explorePlaces', href: '/passport' },
  { key: 'stories', icon: Headphones, labelKey: 'ui.exploreStories', href: '/shravan' },
  { key: 'routes', icon: Route, labelKey: 'ui.exploreRoutes', href: '/yatra' },
  { key: 'groups', icon: Users, labelKey: 'ui.exploreGroups', href: '/parivar' },
  { key: 'events', icon: Calendar, labelKey: 'ui.exploreEvents', href: '/parivar' },
  { key: 'seva', icon: HeartHandshake, labelKey: 'ui.exploreSeva', href: '/seva' },
];

const HEADER_EXPANDED = 176;
const HEADER_COLLAPSED = 56;

/**
 * Header: the painting at the top right (its own soft edges), serif title and a short line at the
 * left. On scroll it collapses to the page name alone, like the other tab pages.
 */
function ExploreHeader({ title, subtitle, progress }: { title: string; subtitle: string; progress: SharedValue<number> }) {
  const image = artwork('exploreHeader');
  // Eased curves (not linear) so the two states hand over softly: the open header drifts up, shrinks and
  // fades with the painting trailing slower; the page name rises into place just after.
  const open = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0, 0.55], [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: interpolate(p, [0, 1], [0, -18], Extrapolation.CLAMP) },
        { scale: interpolate(p, [0, 1], [1, 0.94], Extrapolation.CLAMP) },
      ],
    };
  });
  const art = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0, 0.7], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(p, [0, 1], [0, -8], Extrapolation.CLAMP) }],
    };
  });
  const closed = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0.45, 0.95], [0, 1], Extrapolation.CLAMP),
      transform: [
        { translateY: interpolate(p, [0.45, 1], [10, 0], Extrapolation.CLAMP) },
        { scale: interpolate(p, [0.45, 1], [0.96, 1], Extrapolation.CLAMP) },
      ],
    };
  });
  return (
    <View style={styles.header}>
      {image ? (
        <Animated.View style={[styles.headerImage, art]} pointerEvents="none">
          <Image source={image} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} />
        </Animated.View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, open]} pointerEvents="none">
        <View style={styles.headerText}>
          <AppText variant="headline" display color="heading" accessible={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.headerTitle}>
            {title}
          </AppText>
          <AppText variant="small" roboto color="textSecondary" style={styles.headerSub}>
            {subtitle}
          </AppText>
        </View>
      </Animated.View>
      <Animated.View style={[styles.headerCollapsed, closed]} pointerEvents="none">
        <TitleBadge icon={Compass} size={36} />
        <AppText variant="title" display color="heading" numberOfLines={1} accessible={false}>
          {title}
        </AppText>
      </Animated.View>
      <AppText accessibilityRole="header" style={styles.srOnly}>
        {title}
      </AppText>
      <View style={styles.help}>
        <GuideHelpButton tourId="explore" />
      </View>
    </View>
  );
}

/**
 * Explore: search, the five entry points, then the Brij towns sections in this order: the Brij Towns row,
 * one banner (the town you are in and its destination), "Places in <town>" and, last, "Sacred Places Near
 * You". Stories and the place library are NOT listed here (they have their own pages). Search narrows the
 * Brij towns.
 */
export function ExploreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(false);
  const [state, setState] = useState<BrijState | ''>('');
  const nothing = (query.trim() !== '' || state !== '') && matchingTowns(query, state).length === 0;

  return (
    <AppScreen
      gap={14}
      collapsing={{
        expanded: HEADER_EXPANDED,
        collapsed: HEADER_COLLAPSED,
        render: (progress) => (
          <ExploreHeader title={t('ui.exploreHeroTitle')} subtitle={t('ui.exploreSubtitle')} progress={progress} />
        ),
      }}
    >
      <GuideOffer tourId="explore" />
      <TourTarget id="explore.search">
      <View style={styles.searchRow}>
        <View style={styles.grow}>
          <SearchField pill value={query} onChangeText={setQuery} placeholder={t('ui.exploreSearch')} clearLabel={t('ui.clearSearch')} />
        </View>
        <PressableScale
          onPress={() => setFilters((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={t('presence.filterTowns')}
          accessibilityState={{ expanded: filters }}
          style={[styles.filterButton, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}
        >
          <SlidersHorizontal size={22} color={colors.primary} strokeWidth={2} />
        </PressableScale>
      </View>
      </TourTarget>

      {filters ? (
        <FilterChips
          label={t('presence.filterTowns')}
          value={state}
          onChange={(v) => setState(v as BrijState | '')}
          options={[{ value: '', label: t('presence.filterAll') }, ...BRIJ_STATES.map((st) => ({ value: st, label: stateLabel(t, st) }))]}
        />
      ) : null}

      <TourTarget id="explore.categories">
      <View style={styles.cats}>
        {CATEGORIES.map((c) => {
          const Icon = c.icon;
          return (
            <PressableScale
              key={c.key}
              onPress={() => router.push(c.href as never)}
              accessibilityRole="button"
              accessibilityLabel={t(c.labelKey)}
              style={styles.cat}
            >
              <LinearGradient
                colors={[mix(colors.primarySoft, '#F6C6C0', 0.35), colors.primarySoft]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.catIcon}
              >
                <Icon size={24} color={colors.primary} strokeWidth={2} />
              </LinearGradient>
              <AppText variant="caption" roboto weight="medium" numberOfLines={1} maxScale={1.3}>
                {t(c.labelKey)}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
      </TourTarget>


      {nothing ? <EmptyState art="hills" title={t('ui.exploreNothing')} body={t('ui.exploreNothingBody')} /> : <ExploreTownSections query={query} state={state} />}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: { flex: 1, justifyContent: 'center' },
  headerCollapsed: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, justifyContent: 'flex-start', paddingHorizontal: screenPadding },
  help: { position: 'absolute', top: 6, right: screenPadding },
  srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  headerImage: { position: 'absolute', top: 0, right: 0, height: 176, aspectRatio: 720 / 636 },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  headerTitle: { flexShrink: 1 },
  headerText: { paddingHorizontal: screenPadding, gap: spacing.sm },
  headerSub: { maxWidth: '64%' },
  grow: { flex: 1 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  filterButton: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cats: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  cat: { flex: 1, alignItems: 'center', gap: spacing.xs + 2 },
  catIcon: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
