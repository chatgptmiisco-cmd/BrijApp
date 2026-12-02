import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  Calendar,
  Headphones,
  HeartHandshake,
  Landmark,
  SlidersHorizontal,
  Star,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { resolveAudioLanguage } from '@mera-braj/i18n';
import { mix, radius, screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { FadedArt } from '@/components/FadedArt';
import { FilterChips, PlaceCard, SearchField } from '@/components/discovery';
import { PressableScale } from '@/components/PressableScale';
import { SolidPin } from '@/components/SolidPin';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { artForKey, regionsOf, toStoryView } from '@/features/shravan/story-view';
import { usePreferencesStore } from '@/stores/preferences-store';
import { artwork } from '@/theme/artwork';
import { placeArtworkKey, regionArtworkKey, stampArtworkKey, storyArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';

const PLACE_ART = ['templeArch', 'hills', 'lotus', 'tulsi'] as const;
const MAX_ROWS = 6;

interface Category {
  readonly key: string;
  readonly icon: LucideIcon;
  readonly labelKey: string;
  readonly href: string;
}

// Routes is left out until routes exist as content (none are surveyed yet).
const CATEGORIES: readonly Category[] = [
  { key: 'places', icon: Landmark, labelKey: 'ui.explorePlaces', href: '/passport' },
  { key: 'stories', icon: Headphones, labelKey: 'ui.exploreStories', href: '/shravan' },
  { key: 'groups', icon: Users, labelKey: 'ui.exploreGroups', href: '/parivar' },
  { key: 'events', icon: Calendar, labelKey: 'ui.exploreEvents', href: '/parivar' },
  { key: 'seva', icon: HeartHandshake, labelKey: 'ui.exploreSeva', href: '/seva' },
];

/** Header: the painting at the top right (its own soft edges), serif title and a short line at the left. */
function ExploreHeader({ title, subtitle }: { title: string; subtitle: string }) {
  const image = artwork('exploreHeader');
  return (
    <View style={styles.header}>
      {image ? (
        <Image source={image} contentFit="cover" contentPosition="right top" style={styles.headerImage} accessible={false} />
      ) : null}
      <View style={styles.headerText}>
        <AppText variant="headline" display color="heading" accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="small" roboto color="textSecondary">
          {subtitle}
        </AppText>
      </View>
    </View>
  );
}

function SectionRow({ icon, title, onViewAll, viewAll }: { icon: 'pin' | LucideIcon; title: string; onViewAll: () => void; viewAll: string }) {
  const { colors } = useTheme();
  const Icon = icon === 'pin' ? null : icon;
  return (
    <View style={styles.sectionHead}>
      {Icon ? <Icon size={24} color={colors.primary} strokeWidth={2} /> : <SolidPin size={24} hole={colors.background} />}
      <AppText variant="subtitle" roboto weight="medium" accessibilityRole="header" style={styles.grow}>
        {title}
      </AppText>
      <PressableScale
        onPress={onViewAll}
        accessibilityRole="button"
        accessibilityLabel={viewAll}
        style={[styles.viewAll, { backgroundColor: mix(colors.primarySoft, colors.primary, 0.08) }]}
      >
        <AppText variant="small" roboto weight="medium" color="primary">
          {viewAll}
        </AppText>
        <ArrowRight size={16} color={colors.primary} strokeWidth={2} />
      </PressableScale>
    </View>
  );
}

/**
 * Explore: one place to discover sacred places and stories from the shared content library, with search,
 * region filters and entry points to the other modules. The library is only shown in development and
 * preview builds (production has no reviewed content yet). Distances, routes and favourites are NOT
 * shown: no place has reviewed coordinates, no route is surveyed and the app has no favourites yet.
 */
export function ExploreScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, colors, language } = useTheme();
  const audioPref = usePreferencesStore((s) => s.audioLanguage);
  const showContent = previewFeaturesEnabled();
  const places = useContentList('place');
  const stories = useContentList('story');
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const [filters, setFilters] = useState(false);

  const placeViews = useMemo(
    () =>
      showContent
        ? places.items.map((p) => ({
            id: p.id,
            name: pickLocalized(p.data, 'name', language),
            region: String(p.data.region ?? ''),
            sample: p.sample,
          }))
        : [],
    [places.items, language, showContent],
  );
  const storyViews = useMemo(
    () => (showContent ? stories.items.map((s) => toStoryView(s, resolveAudioLanguage(audioPref, language))) : []),
    [stories.items, audioPref, language, showContent],
  );

  const q = query.trim().toLowerCase();
  const shownPlaces = placeViews.filter(
    (p) => (region === '' || p.region === region) && (q === '' || `${p.name} ${p.region}`.toLowerCase().includes(q)),
  );
  const shownStories = storyViews.filter(
    (s) => (region === '' || s.region === region) && (q === '' || `${s.title} ${s.region} ${s.body}`.toLowerCase().includes(q)),
  );
  const regions = [...new Set([...placeViews.map((p) => p.region), ...regionsOf(storyViews)].filter((r) => r !== ''))];
  const nothing = shownPlaces.length === 0 && shownStories.length === 0;
  const featured = shownStories[0];
  const featuredImage = featured ? artwork(storyArtworkKey(featured.id)) : null;
  const deep = theme.gradients.brand[0];

  return (
    <AppScreen>
      <ExploreHeader title={t('ui.exploreHeroTitle')} subtitle={t('ui.exploreSubtitle')} />

      <View style={styles.searchRow}>
        <View style={styles.grow}>
          <SearchField pill value={query} onChangeText={setQuery} placeholder={t('ui.exploreSearch')} clearLabel={t('ui.clearSearch')} />
        </View>
        {regions.length > 1 ? (
          <PressableScale
            onPress={() => setFilters((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={t('ui.shrRegions')}
            accessibilityState={{ expanded: filters }}
            style={[styles.filterButton, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}
          >
            <SlidersHorizontal size={22} color={colors.primary} strokeWidth={2} />
          </PressableScale>
        ) : null}
      </View>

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
                <Icon size={26} color={colors.primary} strokeWidth={2} />
              </LinearGradient>
              <AppText variant="caption" roboto weight="medium" numberOfLines={1} maxScale={1.3}>
                {t(c.labelKey)}
              </AppText>
            </PressableScale>
          );
        })}
      </View>

      {filters && regions.length > 1 ? (
        <FilterChips
          label={t('ui.shrRegions')}
          value={region}
          onChange={setRegion}
          options={[{ value: '', label: t('ui.historyAll') }, ...regions.map((r) => ({ value: r, label: r }))]}
        />
      ) : null}
      {showContent && (placeViews.some((p) => p.sample) || storyViews.some((s) => s.sample)) ? (
        <StatusPill label={t('ui.exploreSampleShort')} tone="warning" />
      ) : null}

      {featured ? (
        <View>
          <PressableScale
            onPress={() => router.push({ pathname: '/shravan/[id]', params: { id: featured.id } } as never)}
            accessibilityRole="button"
            accessibilityLabel={`${t('ui.shrFeatured')}: ${featured.title}`}
            style={styles.featured}
          >
            <LinearGradient colors={[deep, theme.gradients.brand[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            {featuredImage ? <FadedArt source={featuredImage} surface={deep} anchor="fill" width="54%" /> : null}
            <View style={styles.featuredBody}>
              <View style={[styles.featuredPill, { backgroundColor: colors.card }]}>
                <Star size={13} color={colors.accent} fill={colors.accent} strokeWidth={2} />
                <AppText variant="caption" roboto weight="medium" color="heading">
                  {t('ui.shrFeatured')}
                </AppText>
              </View>
              <AppText variant="title" display color="onHero" numberOfLines={2}>
                {featured.title}
              </AppText>
              <AppText variant="small" roboto color="onHero" numberOfLines={2}>
                {`${featured.region} · ${t('ui.shrAboutMin', { count: featured.minutes })}`}
              </AppText>
              <View style={[styles.featuredButton, { backgroundColor: colors.card }]}>
                <AppText variant="small" roboto weight="medium" color="heading">
                  {t('ui.storiesListen')}
                </AppText>
                <ArrowRight size={15} color={colors.primary} strokeWidth={2} />
              </View>
            </View>
          </PressableScale>
        </View>
      ) : null}

      {nothing ? (
        <EmptyState art="hills" title={t('ui.exploreNothing')} body={showContent ? t('ui.exploreNothingBody') : t('ui.exploreNotYet')} />
      ) : (
        <>
          {shownPlaces.length > 0 ? (
            <>
              <SectionRow icon="pin" title={t('ui.exploreSacred')} viewAll={t('ui.exploreViewAll')} onViewAll={() => router.push('/passport' as never)} />
              <View style={styles.list}>
                {shownPlaces.slice(0, MAX_ROWS).map((p) => {
                  const photo = artwork(placeArtworkKey(p.id));
                  const stamp = artwork(stampArtworkKey(p.id));
                  return (
                    <PlaceCard
                      key={p.id}
                      art={artForKey(p.id, PLACE_ART)}
                      image={photo ?? stamp ?? artwork(regionArtworkKey(p.region))}
                      contain={photo === null && stamp !== null}
                      title={p.name}
                      place={p.region}
                      onPress={() => router.push({ pathname: '/passport/place', params: { id: p.id } } as never)}
                    />
                  );
                })}
              </View>
            </>
          ) : null}
          {shownStories.length > 0 ? (
            <>
              <SectionRow icon={Headphones} title={t('ui.exploreHear')} viewAll={t('ui.exploreViewAll')} onViewAll={() => router.push('/shravan' as never)} />
              <View style={styles.list}>
                {shownStories.slice(0, MAX_ROWS).map((s) => (
                  <PlaceCard
                    key={s.id}
                    art={s.art}
                    image={artwork(storyArtworkKey(s.id))}
                    title={s.title}
                    line={`${s.region} · ${t('ui.shrAboutMin', { count: s.minutes })}`}
                    onPress={() => router.push({ pathname: '/shravan/[id]', params: { id: s.id } } as never)}
                  />
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  header: { marginHorizontal: -screenPadding, height: 176, justifyContent: 'center' },
  headerImage: { position: 'absolute', top: 0, right: 0, height: 176, aspectRatio: 720 / 636 },
  headerText: { paddingHorizontal: screenPadding, gap: spacing.sm, maxWidth: '56%' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  filterButton: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cats: { flexDirection: 'row', justifyContent: 'space-between' },
  cat: { width: 60, alignItems: 'center', gap: spacing.xs + 2 },
  catIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, minHeight: 34, paddingHorizontal: spacing.md + 2, borderRadius: radius.pill },
  list: { gap: spacing.sm },
  featured: { height: 158, borderRadius: 22, overflow: 'hidden', justifyContent: 'center' },
  featuredBody: { paddingVertical: 14, paddingHorizontal: spacing.lg, gap: 6, alignItems: 'flex-start', maxWidth: '66%' },
  featuredPill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingVertical: 4, paddingLeft: 9, paddingRight: 12 },
  featuredButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 36, paddingHorizontal: spacing.lg, borderRadius: radius.pill, marginTop: 2 },
});
