import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { BookOpen, Headphones, ChevronRight, Clock3, History, Languages, Play, RotateCcw, Square, type LucideIcon } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LOCALES, resolveAudioLanguage, type Locale } from '@mera-braj/i18n';
import { mix, radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { TitleBadge } from '@/components/TitleBadge';
import { Art } from '@/components/art/Art';
import { ArtThumb, FilterChips, MediaRow, SearchField } from '@/components/discovery';
import { IconButton } from '@/components/IconButton';
import { PageHeader } from '@/components/PageHeader';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SolidPin } from '@/components/SolidPin';
import { EmptyState } from '@/components/States';
import { useContentList } from '@/core/content/content-service';
import type { ContentItem } from '@/core/content/content-sql';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { artwork } from '@/theme/artwork';
import { storyArtworkKey } from '@/theme/artwork-keys';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useTheme } from '@/theme/ThemeProvider';
import { BhaktiLibrary } from '../bhakti/BhaktiGalleryScreen';
import { GuideHelpButton } from '../guide/GuideHelpButton';
import { GuideOffer } from '../guide/GuideOffer';
import { TourTarget } from '../guide/TourTarget';
import { listRecentListens, type ListenRecord } from './listening-sql';
import { usePlaybackStore } from './playback-store';
import { fetchRemoteStoriesByIds, fetchRemoteStoriesPage } from './stories-remote';
import { filterStories, regionsOf, toStoryView, type StoryView } from './story-view';

const log = createLogger('shravan-screens');

function useStoryViews(langOverride?: Locale, wantIds?: readonly string[]) {
  const { language } = useTheme();
  const pref = usePreferencesStore((s) => s.audioLanguage);
  const lang = langOverride ?? resolveAudioLanguage(pref, language);
  const { items: local, loaded: localLoaded } = useContentList('story');
  // The stories on the server (published; drafts too in development and preview builds), one page at a time.
  // `null` = still asking or unreachable. `next` is where the following page starts (null = that was the last page).
  const [answer, setAnswer] = useState<{ lang: Locale; list: ContentItem[] | null; next: number | null } | null>(null);
  const [extra, setExtra] = useState<{ lang: Locale; list: ContentItem[] } | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    let cancelled = false;
    busy.current = false;
    void fetchRemoteStoriesPage(lang, 0).then((page) => {
      if (cancelled) return;
      setAnswer({ lang, list: page ? page.items : null, next: page ? page.next : null });
    });
    return () => {
      cancelled = true;
    };
  }, [lang]);
  // An answer for another language is ignored, so a story is never read in the wrong language while the new one loads.
  const remote = answer?.lang === lang ? answer.list : null;
  const next = answer?.lang === lang ? answer.next : null;

  /** Brings the next ten stories; the list calls it when the reader scrolls near the end. */
  const loadMore = useCallback(() => {
    if (busy.current || next === null) return;
    busy.current = true;
    void fetchRemoteStoriesPage(lang, next).then((page) => {
      busy.current = false;
      setAnswer((cur) => {
        if (!cur || cur.lang !== lang || cur.next !== next || !page) return cur;
        const have = new Set((cur.list ?? []).map((i) => i.id));
        return { lang, list: [...(cur.list ?? []), ...page.items.filter((i) => !have.has(i.id))], next: page.next };
      });
    });
  }, [lang, next]);

  // Stories that were asked for by id (history, a direct link) but are not on a page the reader has reached.
  const wanted = (wantIds ?? []).join('|');
  useEffect(() => {
    if (!remote || remote.length === 0 || wanted === '') return;
    const have = new Set(remote.map((i) => i.id));
    const missing = wanted.split('|').filter((id) => !have.has(id));
    if (missing.length === 0) return;
    let cancelled = false;
    void fetchRemoteStoriesByIds(lang, missing).then((list) => {
      if (!cancelled && list.length > 0) setExtra({ lang, list });
    });
    return () => {
      cancelled = true;
    };
  }, [lang, remote, wanted]);

  // Server stories lead; if the server has none (or cannot be reached) the phone's own stories are shown as before.
  const items = useMemo(() => {
    if (!remote || remote.length === 0) return local;
    const more = extra?.lang === lang ? extra.list.filter((e) => !remote.some((r) => r.id === e.id)) : [];
    return [...remote, ...more];
  }, [remote, local, extra, lang]);
  const loaded = localLoaded && answer?.lang === lang;
  const stories = useMemo(() => items.map((i) => toStoryView(i, lang)), [items, lang]);
  return { stories, loaded, lang, hasMore: next !== null, loadMore };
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

/** The most recent listening record (real time listened), re-read whenever the screen is shown. */
function useLastListen(): ListenRecord | null {
  const [last, setLast] = useState<ListenRecord | null>(null);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void (async () => {
        try {
          const owner = await identityRepository.ensureActiveOwner();
          const { db } = await getDatabase();
          const list = await listRecentListens(db, owner.id, 1);
          if (!cancelled) setLast(list[0] ?? null);
        } catch (error) {
          log.warn('could not read the last listen', error);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );
  return last;
}

/* ------------------------------------------------------------------ shared pieces */

/** Back button, serif title and a one-line subtitle, with an optional trailing control. */
function ShravanHeader({ title, subtitle, trailing, icon }: { title: string; subtitle?: string; trailing?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <View style={styles.header}>
            {icon ? <TitleBadge icon={icon} /> : null}
      <View style={styles.grow}>
        <AppText variant="title" display color="heading" accessibilityRole="header" numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" roboto color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

function StoryThumb({ story, width = 96, height = 68, badge = true }: { story: StoryView; width?: number; height?: number; badge?: boolean }) {
  const { colors } = useTheme();
  const image = artwork(storyArtworkKey(story.id));
  return (
    <View style={[styles.thumb, { width, height, backgroundColor: colors.primarySoft }]}>
      {image ? <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} /> : <Art name={story.art} width={Math.round(height * 0.8)} />}
      {badge ? (
        <View pointerEvents="none" style={[styles.badge, { backgroundColor: colors.card }]}>
          <Play size={13} color={colors.primary} fill={colors.primary} />
        </View>
      ) : null}
    </View>
  );
}

function StoryRow({ story, onPress, last = false }: { story: StoryView; onPress: () => void; last?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${story.title}. ${t('ui.shrAboutMin', { count: story.minutes })}`}
      style={[styles.storyRow, !last && { borderBottomColor: colors.separator, borderBottomWidth: StyleSheet.hairlineWidth }]}
    >
      <StoryThumb story={story} />
      <View style={styles.grow}>
        <AppText variant="bodyLarge" roboto weight="medium" numberOfLines={2}>
          {story.title}
        </AppText>
        <View style={styles.metaRow}>
          <Clock3 size={14} color={mix(colors.primary, '#000000', 0.25)} strokeWidth={2} />
          <AppText variant="small" roboto color="textSecondary">
            {t('ui.shrAboutMin', { count: story.minutes })}
          </AppText>
        </View>
      </View>
      <ChevronRight size={20} color={colors.text} />
    </PressableScale>
  );
}

function PlayDisc({ story, lang, size = 58, onBrand = true }: { story: StoryView; lang: Locale; size?: number; onBrand?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const playing = usePlaybackStore((s) => s.current?.storyId) === story.id;
  const Icon = playing ? Square : Play;
  return (
    <PressableScale
      onPress={() => (playing ? void usePlaybackStore.getState().stop() : void startStory(story, lang))}
      accessibilityRole="button"
      accessibilityLabel={`${playing ? t('ui.shravanStop') : t('ui.storiesListen')}: ${story.title}`}
      style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: onBrand ? colors.card : colors.primary }]}
    >
      <Icon size={size * 0.44} color={onBrand ? colors.primary : colors.onPrimary} fill={onBrand ? colors.primary : colors.onPrimary} />
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ catalogue */

function FeaturedStoryCard({ story, lang, onOpen }: { story: StoryView; lang: Locale; onOpen: () => void }) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const deep = theme.gradients.brand[1];
  const image = artwork('homeHero');
  return (
    <PressableScale
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.shrFeatured')}: ${story.title}`}
      style={styles.featured}
    >
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {image ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image source={image} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} />
          <LinearGradient
            colors={[deep, withAlpha(deep, 0.78), withAlpha(deep, 0)]}
            locations={[0.12, 0.36, 0.66]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient colors={[withAlpha(deep, 0), deep]} locations={[0.5, 0.9]} style={StyleSheet.absoluteFill} />
        </View>
      ) : (
        <View pointerEvents="none" style={styles.featuredArt}>
          <Art name={story.art} width={170} onBrand />
        </View>
      )}
      <View style={styles.featuredTop}>
        <View style={[styles.regionPill, { borderColor: withAlpha(colors.onHero, 0.7), backgroundColor: withAlpha(deep, 0.35) }]}>
          <Play size={0} color="transparent" />
          <AppText variant="caption" roboto weight="medium" color="onHero">
            {story.region}
          </AppText>
        </View>
        <AppText variant="headline" display color="onHero" numberOfLines={3}>
          {story.title}
        </AppText>
        <AppText variant="small" roboto color="onHero">
          {`${t('ui.shrFeatured')} · ${t('ui.shrAboutMin', { count: story.minutes })}`}
        </AppText>
      </View>
      <View style={styles.featuredBottom}>
        <PlayDisc story={story} lang={lang} />
        <AppText variant="small" roboto color="onHero" style={styles.grow}>
          {`${t('ui.shrVoiceShort')}. ${t('ui.shrTapToListen')}`}
        </AppText>
      </View>
    </PressableScale>
  );
}

/** Header (the approved F design) and the Stories | Bhakti Sangrah switch, shared by both tabs of Brij Shravan. */
function ShravanTop({ tab, onTab }: { tab: 'stories' | 'bhakti'; onTab: (t: 'stories' | 'bhakti') => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <>
      <PageHeader
        title={t('modules.shravan.name')}
        path={t('nav.home')}
        trailing={
          <View style={styles.headerActions}>
            <GuideHelpButton tourId="shravan" />
            <TourTarget id="shravan.history">
              <IconButton icon={History} size={22} accessibilityLabel={t('ui.shravanHistory')} onPress={() => router.push('/shravan/history' as never)} style={styles.headerButton} />
            </TourTarget>
          </View>
        }
      />
      <TourTarget id="shravan.tabs">
      <View style={[styles.tabs, { backgroundColor: colors.primarySoft }]}>
        {(['stories', 'bhakti'] as const).map((k) => (
          <PressableScale key={k} onPress={() => onTab(k)} accessibilityRole="button" accessibilityState={{ selected: tab === k }} style={[styles.tab, tab === k && { backgroundColor: colors.primary }]}>
            <AppText weight="semibold" style={{ color: tab === k ? colors.onPrimary : colors.primary }}>{t(k === 'stories' ? 'bhakti.tabStories' : 'bhakti.title')}</AppText>
          </PressableScale>
        ))}
      </View>
      </TourTarget>

    </>
  );
}

export function ShravanCatalogue() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const last = useLastListen();
  const { stories, loaded, lang, hasMore, loadMore } = useStoryViews(undefined, last ? [last.itemId] : undefined);
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const [tab, setTab] = useState<'stories' | 'bhakti'>('stories');
  // A search or region filter has to see every story, so while one is set the remaining pages are brought in, one after another.
  const filtering = query.trim() !== '' || region !== '';
  useEffect(() => {
    if (filtering && hasMore) loadMore();
  }, [filtering, hasMore, loadMore]);

  const shown = filterStories(stories, query, region);
  const featured = query === '' && region === '' ? shown[0] : undefined;
  const rows = featured ? shown.slice(1) : shown;
  const regionOptions = [{ value: '', label: t('ui.historyAll') }, ...regionsOf(stories).map((r) => ({ value: r, label: r }))];
  const recentStory = last ? stories.find((s) => s.id === last.itemId) : undefined;
  const open = (id: string) => router.push({ pathname: '/shravan/[id]', params: { id } } as never);

  if (tab === 'bhakti') return <BhaktiLibrary top={() => <ShravanTop tab={tab} onTab={setTab} />} />;

  return (
    <AppScreen edges={['top']} gap={14} stickyFirst onEndReached={hasMore ? loadMore : undefined}>
      <ShravanTop tab={tab} onTab={setTab} />
      <GuideOffer tourId="shravan" />
        <>
      {!loaded ? <SkeletonLoader height={240} borderRadius={radius.xxl} /> : null}
      {stories.length > 6 ? (
        <SearchField pill value={query} onChangeText={setQuery} placeholder={t('ui.shrSearch')} clearLabel={t('ui.clearSearch')} />
      ) : null}
      {featured ? <FeaturedStoryCard story={featured} lang={lang} onOpen={() => open(featured.id)} /> : null}
      {regionOptions.length > 2 ? <FilterChips tall options={regionOptions} value={region} onChange={setRegion} label={t('ui.shrRegions')} /> : null}

      {recentStory && last ? (
        <>
          <AppText variant="subtitle" roboto weight="medium" accessibilityRole="header">
            {t('ui.shrRecent')}
          </AppText>
          <PressableScale
            onPress={() => open(recentStory.id)}
            accessibilityRole="button"
            accessibilityLabel={`${t('ui.shrRecent')}: ${recentStory.title}`}
            style={[styles.card, styles.recent, { backgroundColor: colors.card }]}
          >
            <StoryThumb story={recentStory} />
            <View style={styles.grow}>
              <AppText variant="bodyLarge" roboto weight="medium" numberOfLines={2}>
                {recentStory.title}
              </AppText>
              <View style={styles.metaRow}>
                <Clock3 size={14} color={mix(colors.primary, '#000000', 0.25)} strokeWidth={2} />
                <AppText variant="small" roboto color="textSecondary">
                  {t('ui.shrListened', { time: clock(last.playedMs) })}
                </AppText>
              </View>
            </View>
            <PlayDisc story={recentStory} lang={lang} size={44} onBrand={false} />
          </PressableScale>
        </>
      ) : null}

      {rows.length > 0 ? (
        <>
          <AppText variant="subtitle" roboto weight="medium" accessibilityRole="header">
            {t('ui.shrMoreBrij')}
          </AppText>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            {rows.map((s, i) => (
              <StoryRow key={s.id} story={s} last={i === rows.length - 1 && !hasMore} onPress={() => open(s.id)} />
            ))}
            {hasMore ? <SkeletonLoader height={64} borderRadius={radius.xl} /> : null}
          </View>
        </>
      ) : loaded ? (
        <AppText color="textSecondary">{stories.length === 0 ? t('ui.contentEmptyHint') : t('ui.shrNoMatch')}</AppText>
      ) : null}

      <PressableScale
        onPress={() => router.push('/shravan/location' as never)}
        accessibilityRole="button"
        accessibilityLabel={t('ui.shrLocationTitle')}
        style={[styles.locationRow, { backgroundColor: colors.accentSoft }]}
      >
        <View style={[styles.locationDisc, { backgroundColor: colors.card }]}>
          <SolidPin size={24} hole={colors.card} />
        </View>
        <View style={styles.grow}>
          <AppText variant="bodyLarge" roboto weight="medium">
            {t('ui.shrLocationTitle')}
          </AppText>
          <AppText variant="small" roboto color="textSecondary">
            {t('ui.shrLocationSub')}
          </AppText>
        </View>
        <ChevronRight size={20} color={colors.text} />
      </PressableScale>
      {stories.some((s) => s.sample) ? (
        <AppText variant="caption" roboto color="textSecondary" align="center">
          {t('ui.shrSampleShort')}
        </AppText>
      ) : null}
        </>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ details (also the player) */

type DetailTab = 'about' | 'text' | 'related';

function Fact({ icon, text }: { icon: 'pin' | 'clock' | 'book'; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fact}>
      <View style={[styles.factDisc, { backgroundColor: colors.primarySoft }]}>
        {icon === 'pin' ? (
          <SolidPin size={15} hole={colors.primarySoft} />
        ) : icon === 'clock' ? (
          <Clock3 size={15} color={mix(colors.primary, '#000000', 0.25)} strokeWidth={2} />
        ) : (
          <BookOpen size={15} color={mix(colors.primary, '#000000', 0.25)} strokeWidth={2} />
        )}
      </View>
      <AppText variant="small" roboto numberOfLines={2} style={styles.grow}>
        {text}
      </AppText>
    </View>
  );
}

export function StoryDetailsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const base = useStoryViews();
  const [pickedLang, setPickedLang] = useState<Locale | null>(null);
  const [langOpen, setLangOpen] = useState(false);
  const [tab, setTab] = useState<DetailTab>('about');
  const lang = pickedLang ?? base.lang;
  const { stories, loaded } = useStoryViews(lang, id ? [id] : undefined);
  const story = stories.find((s) => s.id === id);
  const current = usePlaybackStore((s) => s.current);
  const elapsed = useElapsed(current?.startedMs ?? null);
  const available = usePlaybackStore((s) => s.available)();

  // The reader picks another language while this story is playing: start it again from the beginning in that language.
  // Waits until the story text of the new language has arrived (`loaded`), so the old text is never read with the new voice.
  const playingLang = current && current.storyId === id ? current.lang : null;
  useEffect(() => {
    if (pickedLang === null || !story || !loaded || playingLang === null || playingLang === pickedLang) return;
    void startStory(story, pickedLang);
  }, [pickedLang, story, loaded, playingLang]);

  if (!story) {
    return (
      <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
        <ShravanHeader icon={Headphones} title={t('modules.shravan.name')} />
        {loaded ? <EmptyState art="flute" title={t('ui.shrNotFound')} body="" /> : <SkeletonLoader height={200} borderRadius={radius.xl} />}
      </AppScreen>
    );
  }
  const playing = current?.storyId === story.id;
  const deep = theme.gradients.brand[1];
  const hero = artwork('homeHero');
  const open = (sid: string) => router.push({ pathname: '/shravan/[id]', params: { id: sid } } as never);
  const sameRegion = stories.filter((s) => s.id !== story.id && s.region === story.region);
  const others = stories.filter((s) => s.id !== story.id);
  const thumb = artwork(storyArtworkKey(story.id));

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <ShravanHeader icon={Headphones} title={t('modules.shravan.name')} subtitle={t('ui.shrSubtitle')} />

      <View>
        <View style={styles.banner}>
          <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {hero ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Image source={hero} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} />
              <LinearGradient
                colors={[deep, withAlpha(deep, 0.5), withAlpha(deep, 0)]}
                locations={[0.06, 0.3, 0.55]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            </View>
          ) : (
            <View pointerEvents="none" style={styles.featuredArt}>
              <Art name={story.art} width={170} onBrand />
            </View>
          )}
          <View style={[styles.audioTag, { backgroundColor: withAlpha(deep, 0.62) }]}>
            <AppText variant="caption" roboto weight="medium" color="onHero">
              {t('ui.shrAudioStory')}
            </AppText>
          </View>
        </View>

        <View style={[styles.detailCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <AppText variant="caption" roboto weight="medium" color="primary" style={styles.upper}>
            {story.region}
          </AppText>
          <AppText variant="title" display color="heading" accessibilityRole="header">
            {story.title}
          </AppText>
          <AppText variant="small" roboto color="textSecondary">
            {`${t('ui.shrAboutMin', { count: story.minutes })}. ${t('ui.shrVoiceNote')}`}
          </AppText>

          {available ? (
            <>
              <View style={styles.controls}>
                <PressableScale
                  onPress={() => void startStory(story, lang)}
                  accessibilityRole="button"
                  accessibilityLabel={t('ui.shrPlayAgain')}
                  style={[styles.pill, { backgroundColor: colors.primarySoft }]}
                >
                  <RotateCcw size={17} color={colors.primary} strokeWidth={2} />
                  <AppText variant="small" roboto weight="medium" color="primary" numberOfLines={1} maxScale={1.2}>
                    {t('ui.shrPlayAgain')}
                  </AppText>
                </PressableScale>
                <View style={[styles.ring, { backgroundColor: mix(colors.primarySoft, '#F6C6C0', 0.3) }]}>
                  <PlayDisc story={story} lang={lang} size={62} onBrand={false} />
                </View>
                <PressableScale
                  onPress={() => setLangOpen((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={t('ui.shrLanguage')}
                  accessibilityState={{ expanded: langOpen }}
                  style={[styles.pill, { backgroundColor: colors.primarySoft }]}
                >
                  <Languages size={17} color={colors.primary} strokeWidth={2} />
                  <AppText variant="small" roboto weight="medium" color="primary" numberOfLines={1} maxScale={1.2}>
                    {LANGUAGE_NATIVE_NAMES[lang]}
                  </AppText>
                </PressableScale>
              </View>
              {playing ? (
                <AppText variant="small" roboto color="textSecondary" align="center" accessibilityLiveRegion="none">
                  {t('ui.shrPlayingNow', { time: clock(elapsed) })}
                </AppText>
              ) : null}
              {langOpen ? (
                <FilterChips
                  label={t('ui.shrLanguage')}
                  value={lang}
                  onChange={(l) => setPickedLang(l)}
                  options={LOCALES.map((l) => ({ value: l, label: LANGUAGE_NATIVE_NAMES[l] }))}
                />
              ) : null}
            </>
          ) : (
            <AppText variant="small" color="textSecondary">
              {t('ui.storiesNoSpeechModule')}
            </AppText>
          )}
        </View>
      </View>

      <SegmentedControl
        accessibilityLabel={t('modules.shravan.name')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'about', label: t('ui.shrTabAbout') },
          { value: 'text', label: t('ui.shrTranscript') },
          { value: 'related', label: t('ui.shrTabRelated') },
        ]}
      />

      {tab === 'about' ? (
        <>
          <View style={[styles.card, styles.about, { backgroundColor: colors.card, borderColor: colors.separator }]}>
            <View style={[styles.aboutThumb, { backgroundColor: colors.primarySoft }]}>
              {thumb ? <Image source={thumb} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} /> : <Art name={story.art} width={70} />}
            </View>
            <View style={[styles.divider, { backgroundColor: colors.separator }]} />
            <View style={styles.facts}>
              <Fact icon="pin" text={story.region} />
              <Fact icon="clock" text={t('ui.shrAboutMin', { count: story.minutes })} />
              <Fact icon="book" text={t('ui.shrVoiceShort')} />
            </View>
          </View>
          {sameRegion.length > 0 ? (
            <>
              <View style={styles.sectionHead}>
                <AppText variant="subtitle" display color="heading" accessibilityRole="header" style={styles.grow}>
                  {t('ui.shrMoreFrom', { name: story.region })}
                </AppText>
              </View>
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                {sameRegion.map((s, i) => (
                  <StoryRow key={s.id} story={s} last={i === sameRegion.length - 1} onPress={() => open(s.id)} />
                ))}
              </View>
            </>
          ) : null}
          {story.sample ? (
            <AppText variant="caption" roboto color="textSecondary">
              {t('ui.storiesSampleNote')}
            </AppText>
          ) : null}
        </>
      ) : null}

      {tab === 'text' ? (
        <View style={[styles.card, styles.textCard, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <AppText roboto>{story.body}</AppText>
        </View>
      ) : null}

      {tab === 'related' ? (
        others.length > 0 ? (
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            {others.map((s, i) => (
              <StoryRow key={s.id} story={s} last={i === others.length - 1} onPress={() => open(s.id)} />
            ))}
          </View>
        ) : (
          <AppText color="textSecondary">{t('ui.shrNoMatch')}</AppText>
        )
      ) : null}
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ full player */

/** The story screen is the player now; this route only forwards to it (or explains that nothing plays). */
export function FullPlayerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const current = usePlaybackStore((s) => s.current);

  if (current) return <Redirect href={{ pathname: '/shravan/[id]', params: { id: current.storyId } } as never} />;
  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <ShravanHeader title={t('ui.shrNowPlaying')} />
      <EmptyState
        art="flute"
        title={t('ui.shrNothingPlaying')}
        body={t('ui.shrNothingPlayingBody')}
        action={{ label: t('ui.shrBrowse'), primary: true, onPress: () => router.replace('/shravan' as never) }}
      />
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ history / downloads / location */

export function ListeningHistoryScreen() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<ListenRecord[] | null>(null);
  const { stories } = useStoryViews(undefined, rows ? rows.map((r) => r.itemId) : undefined);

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
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <ShravanHeader title={t('ui.shravanHistory')} />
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
              image={story ? artwork(storyArtworkKey(story.id)) : null}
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
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <ShravanHeader title={t('ui.shrDownloadsTitle')} />
      <EmptyState art="flute" title={t('ui.shrDownloadsTitle')} body={t('ui.shrDownloadsEmpty')} />
    </AppScreen>
  );
}

export function LocationShravanScreen() {
  const { t } = useTranslation();
  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <ShravanHeader title={t('ui.shrLocationTitle')} />
      <EmptyState art="hills" title={t('ui.shrLocationTitle')} body={t('ui.shrLocationBody')} />
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ mini player */

/** Floating bar while a story is playing: story picture, title, time played and stop. Tapping opens the story. */
export function MiniPlayerBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, colors } = useTheme();
  const current = usePlaybackStore((s) => s.current);
  const elapsed = useElapsed(current?.startedMs ?? null);
  if (!current) return null;
  const image = artwork(storyArtworkKey(current.storyId));
  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/shravan/[id]', params: { id: current.storyId } } as never)}
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.shrNowPlaying')}: ${current.title}`}
      style={styles.mini}
    >
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <ArtThumb art="flute" image={image} size={44} tone="card" rounded={radius.md} />
      <View style={styles.grow}>
        <AppText variant="small" roboto weight="medium" color="onHero" numberOfLines={1} maxScale={1.3}>
          {current.title}
        </AppText>
        <AppText variant="caption" roboto color="onHero" maxScale={1.3}>
          {`${t('ui.shrNowPlaying')} · ${clock(elapsed)}`}
        </AppText>
      </View>
      <PressableScale
        onPress={() => void usePlaybackStore.getState().stop()}
        accessibilityRole="button"
        accessibilityLabel={t('ui.shravanStop')}
        style={[styles.miniStop, { backgroundColor: colors.card }]}
      >
        <Square size={17} color={colors.primary} fill={colors.primary} />
      </PressableScale>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
  tab: { flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerButton: { width: 46, height: 46, borderRadius: 23 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  card: { borderRadius: 18, paddingHorizontal: 10, overflow: 'hidden' },
  recent: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10 },
  storyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 1, marginTop: 4 },
  thumb: { borderRadius: 11, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  featured: { height: 262, borderRadius: radius.xxl, overflow: 'hidden', justifyContent: 'space-between' },
  featuredArt: { position: 'absolute', right: -10, top: 10 },
  featuredTop: { paddingTop: spacing.lg, paddingHorizontal: 18, gap: spacing.sm, alignItems: 'flex-start', maxWidth: '64%' },
  regionPill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: 12 },
  featuredBottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: 18, paddingBottom: 18 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: 18, padding: spacing.md },
  locationDisc: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  banner: { height: 196, borderRadius: radius.xxl, overflow: 'hidden' },
  audioTag: { position: 'absolute', top: 14, right: 14, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 14 },
  detailCard: { marginTop: -34, borderRadius: radius.xxl, borderWidth: StyleSheet.hairlineWidth, padding: 18, gap: spacing.xs + 2 },
  upper: { textTransform: 'uppercase', letterSpacing: 1 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
  ring: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.pill, maxWidth: 124 },
  about: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 10, borderWidth: StyleSheet.hairlineWidth },
  aboutThumb: { width: 112, height: 92, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  facts: { flex: 1, gap: spacing.sm + 2 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  factDisc: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  textCard: { padding: spacing.lg, borderWidth: StyleSheet.hairlineWidth },
  mini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    borderRadius: 20,
    paddingLeft: 10,
    paddingRight: 14,
    overflow: 'hidden',
  },
  miniStop: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
