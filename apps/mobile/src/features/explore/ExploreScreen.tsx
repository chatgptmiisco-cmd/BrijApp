import { useRouter } from 'expo-router';
import { Calendar, Headphones, HeartHandshake, Landmark, Users, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { resolveAudioLanguage } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { DevotionalHero } from '@/components/DevotionalHero';
import { FilterChips, MediaRow, SearchField } from '@/components/discovery';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { artForKey, regionsOf, toStoryView } from '@/features/shravan/story-view';
import { usePreferencesStore } from '@/stores/preferences-store';
import { artwork } from '@/theme/artwork';
import { regionArtworkKey, storyArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';

const PLACE_ART = ['templeArch', 'hills', 'lotus', 'tulsi'] as const;
const MAX_ROWS = 6;

interface Category {
  readonly key: string;
  readonly icon: LucideIcon;
  readonly labelKey: string;
  readonly href: string;
}

// Routes are left out on purpose: there are no surveyed routes yet.
const CATEGORIES: readonly Category[] = [
  { key: 'places', icon: Landmark, labelKey: 'ui.explorePlaces', href: '/passport' },
  { key: 'stories', icon: Headphones, labelKey: 'ui.exploreStories', href: '/shravan' },
  { key: 'groups', icon: Users, labelKey: 'ui.exploreGroups', href: '/parivar' },
  { key: 'events', icon: Calendar, labelKey: 'ui.exploreEvents', href: '/parivar' },
  { key: 'seva', icon: HeartHandshake, labelKey: 'ui.exploreSeva', href: '/seva' },
];

/**
 * Explore: one place to discover sacred places and stories from the shared content library, with search,
 * region filters and entry points to the other modules. The library is only shown in development and
 * preview builds (production has no reviewed content yet). Distances and a map are NOT shown: no place
 * has reviewed coordinates.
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

  return (
    <AppScreen>
      <DevotionalHero
        variant="light"
        artworkKey="exploreHero"
        fallbackArt="hills"
        title={t('ui.exploreHeroTitle')}
        subtitle={t('ui.exploreSubtitle')}
        minHeight={150}
      />
      <SearchField value={query} onChangeText={setQuery} placeholder={t('ui.exploreSearch')} clearLabel={t('ui.clearSearch')} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats}>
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
              <View style={[styles.catIcon, { backgroundColor: colors.primarySoft }]}>
                <Icon size={24} color={colors.primary} />
              </View>
              <AppText variant="caption" weight="semibold" numberOfLines={1} maxScale={1.3}>
                {t(c.labelKey)}
              </AppText>
            </PressableScale>
          );
        })}
      </ScrollView>

      {regions.length > 1 ? (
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

      {nothing ? (
        <EmptyState art="hills" title={t('ui.exploreNothing')} body={showContent ? t('ui.exploreNothingBody') : t('ui.exploreNotYet')} />
      ) : (
        <>
          {shownPlaces.length > 0 ? (
            <>
              <View style={styles.sectionHead}>
                <AppText variant="subtitle" display accessibilityRole="header" style={styles.grow}>
                  {t('ui.exploreSacred')}
                </AppText>
                <PressableScale onPress={() => router.push('/passport' as never)} accessibilityRole="button" accessibilityLabel={t('ui.exploreViewAll')}>
                  <AppText variant="small" weight="semibold" color="primary">
                    {t('ui.exploreViewAll')}
                  </AppText>
                </PressableScale>
              </View>
              {shownPlaces.slice(0, MAX_ROWS).map((p) => (
                <MediaRow
                  key={p.id}
                  art={artForKey(p.id, PLACE_ART)}
                  image={artwork(regionArtworkKey(p.region))}
                  title={p.name}
                  subtitle={[p.region, p.sample ? t('ui.storiesSampleTag') : ''].filter((x) => x !== '').join(' · ')}
                  onPress={() => router.push({ pathname: '/passport/place', params: { id: p.id } } as never)}
                />
              ))}
            </>
          ) : null}
          {shownStories.length > 0 ? (
            <>
              <View style={styles.sectionHead}>
                <AppText variant="subtitle" display accessibilityRole="header" style={styles.grow}>
                  {t('ui.exploreHear')}
                </AppText>
                <PressableScale onPress={() => router.push('/shravan' as never)} accessibilityRole="button" accessibilityLabel={t('ui.exploreViewAll')}>
                  <AppText variant="small" weight="semibold" color="primary">
                    {t('ui.exploreViewAll')}
                  </AppText>
                </PressableScale>
              </View>
              {shownStories.slice(0, MAX_ROWS).map((s) => (
                <MediaRow
                  key={s.id}
                  art={s.art}
                  image={artwork(storyArtworkKey(s.id))}
                  title={s.title}
                  subtitle={`${s.region} · ${t('ui.shrAboutMin', { count: s.minutes })}`}
                  onPress={() => router.push({ pathname: '/shravan/[id]', params: { id: s.id } } as never)}
                />
              ))}
            </>
          ) : null}
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  cats: { gap: spacing.md, paddingVertical: 2 },
  cat: { width: 72, alignItems: 'center', gap: spacing.xs },
  catIcon: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
