import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Clock3, Download, History, MapPin, Pause, Play, Square } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LOCALES, resolveAudioLanguage, type Locale } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { DevotionalHero } from '@/components/DevotionalHero';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { ArtThumb, FilterChips, MediaRow, SearchField } from '@/components/discovery';
import { IconButton } from '@/components/IconButton';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useContentList } from '@/core/content/content-service';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { artwork } from '@/theme/artwork';
import { storyArtworkKey } from '@/theme/artwork-keys';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useTheme } from '@/theme/ThemeProvider';
import { listRecentListens, type ListenRecord } from './listening-sql';
import { usePlaybackStore } from './playback-store';
import { filterStories, regionsOf, toStoryView, type StoryView } from './story-view';

const log = createLogger('shravan-screens');

function useStoryViews(langOverride?: Locale) {
  const { language } = useTheme();
  const pref = usePreferencesStore((s) => s.audioLanguage);
  const lang = langOverride ?? resolveAudioLanguage(pref, language);
  const { items, loaded } = useContentList('story');
  const stories = useMemo(() => items.map((i) => toStoryView(i, lang)), [items, lang]);
  return { stories, loaded, lang };
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Time since the current story started, refreshed each second while something is playing. */
function useElapsed(startedMs: number | null): number {
  const [now, setNow] = useState(startedMs ?? 0);
  useEffect(() => {
    if (startedMs === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedMs]);
  return startedMs === null ? 0 : Math.max(0, now - startedMs);
}

function startStory(story: StoryView, lang: Locale) {
  return usePlaybackStore.getState().play({
    storyId: story.id,
    title: story.title,
    region: story.region,
    lang,
    text: story.body,
    sample: story.sample,
  });
}

function PlayCircle({ story, lang, size = 40 }: { story: StoryView; lang: Locale; size?: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const playingId = usePlaybackStore((s) => s.current?.storyId);
  const playing = playingId === story.id;
  const Icon = playing ? Square : Play;
  return (
    <PressableScale
      onPress={() => (playing ? void usePlaybackStore.getState().stop() : void startStory(story, lang))}
      accessibilityRole="button"
      accessibilityLabel={`${playing ? t('ui.shravanStop') : t('ui.storiesListen')}: ${story.title}`}
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, borderColor: colors.primary }]}
    >
      <Icon size={size * 0.42} color={colors.primary} fill={colors.primary} />
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ catalogue */

export function ShravanCatalogue() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { stories, loaded, lang } = useStoryViews();
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');

  const shown = filterStories(stories, query, region);
  const featured = query === '' && region === '' ? shown[0] : undefined;
  const rows = featured ? shown.slice(1) : shown;
  const regionOptions = [{ value: '', label: t('ui.historyAll') }, ...regionsOf(stories).map((r) => ({ value: r, label: r }))];

  const header = (
    <View style={styles.headerBlock}>
      <AppText color="textSecondary">{t('ui.shrSubtitle')}</AppText>
      <SearchField value={query} onChangeText={setQuery} placeholder={t('ui.shrSearch')} clearLabel={t('ui.clearSearch')} />
      {regionOptions.length > 2 ? (
        <FilterChips options={regionOptions} value={region} onChange={setRegion} label={t('ui.shrRegions')} />
      ) : null}
      {stories.some((s) => s.sample) ? <StatusPill label={t('ui.shrSampleShort')} tone="warning" /> : null}
      {featured ? (
        <PressableScale
          onPress={() => router.push({ pathname: '/shravan/[id]', params: { id: featured.id } } as never)}
          accessibilityRole="button"
          accessibilityLabel={`${t('ui.shrFeatured')}: ${featured.title}`}
        >
          <DevotionalHero
            artworkKey={storyArtworkKey(featured.id) ?? 'shravanCover'}
            fallbackArt="flute"
            title={featured.title}
            subtitle={`${featured.region} · ${t('ui.shrAboutMin', { count: featured.minutes })}`}
            minHeight={196}
          >
            <View style={styles.featuredFoot}>
              <View style={styles.grow}>
                <StatusPill label={t('ui.shrFeatured')} tone="primary" />
              </View>
              <PlayCircleOnBrand story={featured} lang={lang} />
            </View>
          </DevotionalHero>
        </PressableScale>
      ) : null}
      <AppText variant="subtitle" accessibilityRole="header">
        {t('ui.shrExplore')}
      </AppText>
    </View>
  );

  return (
    <AppScreen edges={['top']} scroll={false}>
      <AppHeader
        title={t('modules.shravan.name')}
        back
        trailing={
          <View style={styles.trailing}>
            <IconButton icon={History} accessibilityLabel={t('ui.shravanHistory')} onPress={() => router.push('/shravan/history' as never)} />
            <IconButton icon={Download} accessibilityLabel={t('ui.shrDownloadsTitle')} onPress={() => router.push('/shravan/downloads' as never)} />
          </View>
        }
      />
      <FlatList
        data={rows}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <MediaRow
            art={item.art}
            image={artwork(storyArtworkKey(item.id))}
            title={item.title}
            subtitle={`${item.region} · ${t('ui.shrAboutMin', { count: item.minutes })}`}
            onPress={() => router.push({ pathname: '/shravan/[id]', params: { id: item.id } } as never)}
            trailing={<PlayCircle story={item} lang={lang} />}
          />
        )}
        ListEmptyComponent={
          loaded ? (
            <AppText color="textSecondary">{stories.length === 0 ? t('ui.contentEmptyHint') : t('ui.shrNoMatch')}</AppText>
          ) : (
            <SkeletonLoader height={64} borderRadius={radius.xl} />
          )
        }
        ListFooterComponent={
          <PressableScale
            onPress={() => router.push('/shravan/location' as never)}
            accessibilityRole="button"
            accessibilityLabel={t('ui.shrLocationTitle')}
            style={[styles.locationRow, { backgroundColor: colors.accentSoft }]}
          >
            <MapPin size={22} color={colors.primary} />
            <View style={styles.grow}>
              <AppText weight="semibold">{t('ui.shrLocationTitle')}</AppText>
              <AppText variant="small" color="textSecondary">
                {t('ui.shrLocationSub')}
              </AppText>
            </View>
          </PressableScale>
        }
      />
    </AppScreen>
  );
}

function PlayCircleOnBrand({ story, lang }: { story: StoryView; lang: Locale }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const playing = usePlaybackStore((s) => s.current?.storyId) === story.id;
  const Icon = playing ? Square : Play;
  return (
    <PressableScale
      onPress={() => (playing ? void usePlaybackStore.getState().stop() : void startStory(story, lang))}
      accessibilityRole="button"
      accessibilityLabel={`${playing ? t('ui.shravanStop') : t('ui.storiesListen')}: ${story.title}`}
      style={[styles.circle, styles.circleOnBrand, { backgroundColor: colors.card }]}
    >
      <Icon size={18} color={colors.primary} fill={colors.primary} />
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ details */

export function StoryDetailsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const base = useStoryViews();
  const [pickedLang, setPickedLang] = useState<Locale | null>(null);
  const lang = pickedLang ?? base.lang;
  const { stories, loaded } = useStoryViews(lang);
  const story = stories.find((s) => s.id === id);
  const [showText, setShowText] = useState(false);
  const playingId = usePlaybackStore((s) => s.current?.storyId);
  const available = usePlaybackStore((s) => s.available)();

  if (!story) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('modules.shravan.name')} back />
        {loaded ? <EmptyState art="flute" title={t('ui.shrNotFound')} body="" /> : <SkeletonLoader height={200} borderRadius={radius.xl} />}
      </AppScreen>
    );
  }
  const playing = playingId === story.id;

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('modules.shravan.name')} back />
      <View style={[styles.cover, { backgroundColor: colors.primarySoft }]}>
        {artwork(storyArtworkKey(story.id)) ? (
          <Image source={artwork(storyArtworkKey(story.id))} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
        ) : (
          <Art name={story.art} width={150} />
        )}
      </View>
      <View style={styles.block}>
        <AppText variant="caption" weight="semibold" color="textSecondary" style={styles.upper}>
          {story.region}
        </AppText>
        <AppText variant="title" accessibilityRole="header">
          {story.title}
        </AppText>
        <View style={styles.metaRow}>
          <Clock3 size={14} color={colors.textSecondary} />
          <AppText variant="small" color="textSecondary">
            {t('ui.shrAboutMin', { count: story.minutes })}
          </AppText>
          {story.sample ? <StatusPill label={t('ui.storiesSampleTag')} tone="warning" /> : null}
        </View>
      </View>

      <FilterChips
        label={t('ui.shrLanguage')}
        value={lang}
        onChange={(l) => setPickedLang(l)}
        options={LOCALES.map((l) => ({ value: l, label: LANGUAGE_NATIVE_NAMES[l] }))}
      />

      {available ? (
        playing ? (
          <View style={styles.row}>
            <View style={styles.grow}>
              <PrimaryButton label={t('ui.shrOpenPlayer')} onPress={() => router.push('/shravan/player' as never)} />
            </View>
            <SecondaryButton label={t('ui.shravanStop')} onPress={() => void usePlaybackStore.getState().stop()} />
          </View>
        ) : (
          <PrimaryButton
            label={t('ui.storiesListen')}
            icon={<Play size={20} color={colors.onPrimary} />}
            onPress={() => void startStory(story, lang)}
          />
        )
      ) : (
        <AppText variant="small" color="textSecondary">
          {t('ui.storiesNoSpeechModule')}
        </AppText>
      )}
      <AppText variant="caption" color="textSecondary">
        {t('ui.shrVoiceNote')}
      </AppText>

      <SecondaryButton label={showText ? t('ui.shrHideStory') : t('ui.shrReadStory')} onPress={() => setShowText((v) => !v)} />
      {showText ? <AppText>{story.body}</AppText> : null}
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ full player */

export function FullPlayerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const current = usePlaybackStore((s) => s.current);
  const { stories } = useStoryViews(current?.lang);
  const elapsed = useElapsed(current?.startedMs ?? null);
  const story = stories.find((s) => s.id === current?.storyId);

  if (!current) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('ui.shrNowPlaying')} back />
        <EmptyState
          art="flute"
          title={t('ui.shrNothingPlaying')}
          body={t('ui.shrNothingPlayingBody')}
          action={{ label: t('ui.shrBrowse'), primary: true, onPress: () => router.replace('/shravan' as never) }}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.shrNowPlaying')} back />
      <View style={[styles.cover, styles.coverTall, { backgroundColor: colors.primary }]}>
        <Art name={story?.art ?? 'flute'} width={170} onBrand />
      </View>
      <View style={styles.block}>
        <AppText variant="title" accessibilityRole="header">
          {current.title}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {`${current.region} · ${LANGUAGE_NATIVE_NAMES[current.lang]}`}
        </AppText>
        <AppText variant="headline" accessibilityLiveRegion="none">
          {clock(elapsed)}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {t('ui.shrVoiceNote')}
        </AppText>
      </View>
      <View style={styles.row}>
        <View style={styles.grow}>
          <SecondaryButton
            label={t('ui.shravanStop')}
            icon={<Square size={18} color={colors.primary} />}
            onPress={() => void usePlaybackStore.getState().stop()}
          />
        </View>
        {story ? (
          <View style={styles.grow}>
            <PrimaryButton label={t('ui.shrPlayAgain')} icon={<Play size={18} color={colors.onPrimary} />} onPress={() => void startStory(story, current.lang)} />
          </View>
        ) : null}
      </View>
      {story ? (
        <ScrollView style={styles.transcript}>
          <AppText variant="subtitle">{t('ui.shrTranscript')}</AppText>
          <AppText>{story.body}</AppText>
        </ScrollView>
      ) : null}
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ history / downloads / location */

export function ListeningHistoryScreen() {
  const { t } = useTranslation();
  const { stories } = useStoryViews();
  const [rows, setRows] = useState<ListenRecord[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const list = await listRecentListens(db, owner.id, 50);
        if (!cancelled) setRows(list);
      } catch (error) {
        log.warn('could not read listening history', error);
        if (!cancelled) setRows([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.shravanHistory')} back />
      {rows === null ? (
        <SkeletonLoader height={64} borderRadius={radius.xl} />
      ) : rows.length === 0 ? (
        <EmptyState art="flute" title={t('ui.shravanHistoryEmpty')} body="" />
      ) : (
        rows.map((r) => {
          const story = stories.find((s) => s.id === r.itemId);
          return (
            <MediaRow
              key={r.id}
              art={story?.art ?? 'flute'}
              title={story?.title ?? r.itemId}
              subtitle={`${new Date(r.startedAt).toLocaleDateString()} · ${clock(r.playedMs)}${r.completed ? ' ✓' : ''}`}
            />
          );
        })
      )}
    </AppScreen>
  );
}

export function DownloadsScreen() {
  const { t } = useTranslation();
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.shrDownloadsTitle')} back />
      <EmptyState art="flute" title={t('ui.shrDownloadsTitle')} body={t('ui.shrDownloadsEmpty')} />
    </AppScreen>
  );
}

export function LocationShravanScreen() {
  const { t } = useTranslation();
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.shrLocationTitle')} back />
      <EmptyState art="hills" title={t('ui.shrLocationTitle')} body={t('ui.shrLocationBody')} />
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ mini player */

/** Persistent strip while a story is playing: title, elapsed time, stop. Tapping opens the full player. */
export function MiniPlayerBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const current = usePlaybackStore((s) => s.current);
  const elapsed = useElapsed(current?.startedMs ?? null);
  if (!current) return null;
  return (
    <PressableScale
      onPress={() => router.push('/shravan/player' as never)}
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.shrNowPlaying')}: ${current.title}`}
      style={[styles.mini, { backgroundColor: colors.primary }]}
    >
      <ArtThumb art="flute" size={36} tone="card" rounded={radius.md} />
      <View style={styles.grow}>
        <AppText variant="small" weight="bold" color="onPrimary" numberOfLines={1} maxScale={1.3}>
          {current.title}
        </AppText>
        <AppText variant="caption" color="onPrimary" maxScale={1.3}>
          {`${t('ui.shrNowPlaying')} · ${clock(elapsed)}`}
        </AppText>
      </View>
      <PressableScale
        onPress={() => void usePlaybackStore.getState().stop()}
        accessibilityRole="button"
        accessibilityLabel={t('ui.shravanStop')}
        style={styles.miniStop}
      >
        <Pause size={20} color={colors.onPrimary} />
      </PressableScale>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  headerBlock: { gap: spacing.md, paddingBottom: spacing.sm },
  listContent: { paddingBottom: spacing.xl, gap: 0 },
  trailing: { flexDirection: 'row', gap: spacing.xs },
  grow: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  upper: { textTransform: 'uppercase', letterSpacing: 0.6 },
  featured: { borderRadius: radius.xxl, padding: spacing.xl, gap: spacing.sm, overflow: 'hidden', minHeight: 170, justifyContent: 'flex-end' },
  featuredArt: { position: 'absolute', right: -20, top: -10 },
  featuredFoot: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  circleOnBrand: { width: 44, height: 44, borderRadius: 22, borderWidth: 0 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.lg, marginTop: spacing.lg },
  cover: { borderRadius: radius.xxl, height: 170, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  coverTall: { height: 230 },
  block: { gap: spacing.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  transcript: { maxHeight: 260 },
  mini: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, borderRadius: radius.lg, paddingHorizontal: spacing.md },
  miniStop: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
