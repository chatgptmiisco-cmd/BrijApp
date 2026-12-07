import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  Calendar,
  Compass,
  Headphones,
  HeartHandshake,
  Landmark,
  SlidersHorizontal,
  Star,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { resolveAudioLanguage } from '@mera-braj/i18n';
import { mix, radius, screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { TitleBadge } from '@/components/TitleBadge';
import { FadedArt } from '@/components/FadedArt';
import { FilterChips, PlaceCard, SearchField } from '@/components/discovery';
import { PressableScale } from '@/components/PressableScale';
import { SolidPin } from '@/components/SolidPin';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { artForKey, regionsOf, toStoryView, type StoryView } from '@/features/shravan/story-view';
import { usePreferencesStore } from '@/stores/preferences-store';
import { artwork } from '@/theme/artwork';
import { placeArtworkKey, regionArtworkKey, stampArtworkKey, storyArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';

const PLACE_ART = ['templeArch', 'hills', 'lotus', 'tulsi'] as const;
const MAX_ROWS = 6;
const CAROUSEL_GAP = 12;
const AUTO_MS = 4500;
interface ScrollerInstance {
  scrollTo: (options: { x: number; animated?: boolean }) => void;
}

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
          <View style={styles.headerTitleRow}>
            <TitleBadge icon={Compass} />
            <AppText variant="headline" display color="heading" accessible={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.headerTitle}>
              {title}
            </AppText>
          </View>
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
    </View>
  );
}

const FEATURED_MAX = 3;

/** One featured story: pill, title, line and a Listen button over the story painting. */
function FeaturedSlide({ story, width, onOpen }: { story: StoryView; width: number; onOpen: () => void }) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const deep = theme.gradients.brand[0];
  const image = artwork(storyArtworkKey(story.id));
  return (
    <PressableScale
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.shrFeatured')}: ${story.title}`}
      style={[styles.featured, { width }]}
    >
      <LinearGradient colors={[deep, theme.gradients.brand[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {image ? <FadedArt source={image} surface={deep} anchor="fill" width="62%" /> : null}
      <View style={styles.featuredBody}>
        <View style={[styles.featuredPill, { backgroundColor: colors.card }]}>
          <Star size={13} color={colors.accent} fill={colors.accent} strokeWidth={2} />
          <AppText variant="caption" roboto weight="medium" color="heading" numberOfLines={1} maxScale={1.15}>
            {t('ui.shrFeatured')}
          </AppText>
        </View>
        <AppText variant="subtitle" display color="onHero" numberOfLines={2} maxScale={1.2}>
          {story.title}
        </AppText>
        <AppText variant="small" roboto color="onHero" numberOfLines={2} maxScale={1.15}>
          {`${story.region} · ${t('ui.shrAboutMin', { count: story.minutes })}`}
        </AppText>
        <View style={[styles.featuredButton, { backgroundColor: colors.card }]}>
          <AppText variant="small" roboto weight="medium" color="heading" maxScale={1.15}>
            {t('ui.storiesListen')}
          </AppText>
          <ArrowRight size={15} color={colors.primary} strokeWidth={2} />
        </View>
      </View>
    </PressableScale>
  );
}

/** Swipeable featured stories with page dots (the dots show only when there is more than one). */
function FeaturedCarousel({ stories, onOpen }: { stories: readonly StoryView[]; onOpen: (id: string) => void }) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollerInstance>(null);
  const touching = useRef(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const width = windowWidth - screenPadding * 2;
  const step = width + CAROUSEL_GAP;
  const count = stories.length;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  // Moves to the next card every few seconds; stops while a finger is on it and for reduced motion.
  useEffect(() => {
    if (count < 2 || reduceMotion) return undefined;
    const timer = setInterval(() => {
      if (touching.current) return;
      setIndex((current) => {
        const next = (current + 1) % count;
        scroller.current?.scrollTo({ x: next * step, animated: true });
        return next;
      });
    }, AUTO_MS);
    return () => clearInterval(timer);
  }, [count, reduceMotion, step]);
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / step);
    setIndex(Math.max(0, Math.min(stories.length - 1, i)));
  };
  return (
    <View>
      <ScrollView
        ref={scroller as never}
        horizontal
        onScrollBeginDrag={() => {
          touching.current = true;
        }}
        onScrollEndDrag={() => {
          touching.current = false;
        }}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={step}
        snapToAlignment="start"
        onMomentumScrollEnd={onEnd}
        contentContainerStyle={styles.carouselTrack}
      >
        {stories.map((s) => (
          <FeaturedSlide key={s.id} story={s} width={width} onOpen={() => onOpen(s.id)} />
        ))}
      </ScrollView>
      {stories.length > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {stories.map((s, i) => (
            <View key={s.id} style={[styles.dot, { backgroundColor: i === index ? colors.primary : mix(colors.border, colors.primarySoft, 0.4) }]} />
          ))}
        </View>
      ) : null}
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
  const { colors, language } = useTheme();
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
  // Only stories that have their own painting lead the carousel, so every card shows a different picture
  // that belongs to its story. A story without a painting is never given someone else's.
  const withArt = shownStories.filter((s) => artwork(storyArtworkKey(s.id)) !== null);
  const featuredStories = (withArt.length > 0 ? withArt : shownStories).slice(0, FEATURED_MAX);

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

      {featuredStories.length > 0 ? (
        <FeaturedCarousel stories={featuredStories} onOpen={(id) => router.push({ pathname: '/shravan/[id]', params: { id } } as never)} />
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
  header: { flex: 1, justifyContent: 'center' },
  headerCollapsed: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, justifyContent: 'flex-start', paddingHorizontal: screenPadding },
  srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  headerImage: { position: 'absolute', top: 0, right: 0, height: 176, aspectRatio: 720 / 636 },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  headerTitle: { flexShrink: 1 },
  headerText: { paddingHorizontal: screenPadding, gap: spacing.sm },
  headerSub: { maxWidth: '64%' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  filterButton: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cats: { flexDirection: 'row', justifyContent: 'space-between' },
  cat: { width: 60, alignItems: 'center', gap: spacing.xs + 2 },
  catIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, minHeight: 34, paddingHorizontal: spacing.md + 2, borderRadius: radius.pill },
  list: { gap: spacing.sm },
  carouselTrack: { gap: CAROUSEL_GAP },
  featured: { minHeight: 158, borderRadius: 22, overflow: 'hidden', justifyContent: 'center' },
  featuredBody: { paddingVertical: 16, paddingHorizontal: spacing.lg, gap: 6, alignItems: 'flex-start', width: '68%' },
  featuredPill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingVertical: 4, paddingLeft: 9, paddingRight: 12 },
  featuredButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 38, paddingHorizontal: spacing.lg, borderRadius: radius.pill, marginTop: 4 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
