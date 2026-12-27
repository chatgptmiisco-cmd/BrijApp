import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Clock3, Download, Headphones, History, Languages, MapPin, Play, RotateCcw, Square } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LOCALES, type Locale } from '@mera-braj/i18n';
import { AppText } from '@/components/AppText';
import { SkeletonLoader } from '@/components/Progress';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebDialog } from '@/web/ui/WebDialog';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { WebStat } from '@/web/ui/WebStat';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { listRecentListens, type ListenRecord } from './listening-sql';
import { usePlaybackStore } from './playback-store';
import { Equalizer, StoryPicture, useElapsedMs } from './ShravanWebScreen';
import { clock, startStory, useStoryViews } from './ShravanScreens';
import { type StoryView } from './story-view';

const log = createLogger('shravan-depth-web');

/** Opens a story's own page. */
function useOpenStory() {
  const router = useRouter();
  return (id: string) => router.push({ pathname: '/shravan/[id]', params: { id } } as never);
}

/** Row link to a story: small painting, title, region and length. */
function StoryLinkRow({ story, onOpen, trailing }: { story: StoryView; onOpen: () => void; trailing?: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const playing = usePlaybackStore((s) => s.current?.storyId) === story.id;
  return (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={`${story.title}. ${story.region}. ${t('ui.shrAboutMin', { count: story.minutes })}`}
      onPress={onOpen}
      style={({ hovered, focused }) => [
        styles.linkRow,
        hovered && { backgroundColor: colors.primarySoft },
        focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: -2 } as never),
        { transitionProperty: 'background-color', transitionDuration: '140ms' } as never,
      ]}
    >
      <View style={styles.thumb}>
        <StoryPicture story={story} artSize={34} />
      </View>
      <View style={styles.flex}>
        <AppText display variant="body" color="heading" numberOfLines={2} style={styles.rowTitle}>
          {story.title}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {story.region ? `${story.region} · ` : ''}
          {t('ui.shrAboutMin', { count: story.minutes })}
        </AppText>
      </View>
      {playing ? <Equalizer active height={16} color={colors.primary} /> : null}
      {trailing}
    </WebPressable>
  );
}

function PageTop({ title, subtitle, back = true }: { title: string; subtitle?: string; back?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={styles.top}>
      {back ? <WebButton kind="quiet" icon={Headphones} label={t('web.shravan.allStories')} onPress={() => router.push('/shravan' as never)} /> : null}
      <SectionHead title={title} subtitle={subtitle} />
    </View>
  );
}

/* ------------------------------------------------------------------ story detail */

function LanguageDialog({ visible, value, onPick, onClose }: { visible: boolean; value: Locale; onPick: (l: Locale) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <WebDialog visible={visible} onClose={onClose} title={t('ui.shrLanguage')} width={440}>
      {LOCALES.map((l) => {
        const selected = l === value;
        return (
          <WebPressable
            key={l}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            onPress={() => {
              onPick(l);
              onClose();
            }}
            style={({ hovered, focused }) => [
              styles.langRow,
              { backgroundColor: selected ? colors.primarySoft : hovered ? colors.surface : 'transparent', borderColor: selected ? colors.primary : colors.separator },
              focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
            ]}
          >
            <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
              {LANGUAGE_NATIVE_NAMES[l]}
            </AppText>
            {selected ? <Check size={20} color={colors.primary} /> : null}
          </WebPressable>
        );
      })}
    </WebDialog>
  );
}

/** Editorial reading page: painting, title, a ~680 px reading column and a side panel with listen, language, share and more stories. */
export function StoryDetailWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isMobile, isWide } = useBreakpoint();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const open = useOpenStory();
  const base = useStoryViews();
  const [pickedLang, setPickedLang] = useState<Locale | null>(null);
  const [langOpen, setLangOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const lang = pickedLang ?? base.lang;
  const { stories, loaded } = useStoryViews(lang, id ? [id] : undefined);
  const story = stories.find((s) => s.id === id);
  const current = usePlaybackStore((s) => s.current);
  const available = usePlaybackStore((s) => s.available)();
  const elapsed = useElapsedMs(current?.startedMs ?? null);

  // Same rule as the phone: choosing another language while this story plays restarts it in that language, once its text has arrived.
  const playingLang = current && current.storyId === id ? current.lang : null;
  useEffect(() => {
    if (pickedLang === null || !story || !loaded || playingLang === null || playingLang === pickedLang) return;
    void startStory(story, pickedLang);
  }, [pickedLang, story, loaded, playingLang]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  const canCopy = typeof navigator !== 'undefined' && !!navigator.clipboard?.writeText;
  const paragraphs = useMemo(() => (story ? story.body.split(/\n+/).map((p) => p.trim()).filter(Boolean) : []), [story]);

  if (!story) {
    return (
      <WebPage maxWidth={900}>
        {loaded ? (
          <WebEmpty icon={Headphones} title={t('ui.shrNotFound')} actionLabel={t('ui.shrBrowse')} onAction={() => router.replace('/shravan' as never)} />
        ) : (
          <View accessibilityLabel={t('web.shravan.loadingStory')} accessibilityRole="progressbar" style={styles.skeleton}>
            <SkeletonLoader height={320} borderRadius={28} />
            <SkeletonLoader height={120} borderRadius={20} />
          </View>
        )}
      </WebPage>
    );
  }

  const playing = current?.storyId === story.id;
  const sameRegion = stories.filter((s) => s.id !== story.id && s.region === story.region).slice(0, 5);
  const others = stories.filter((s) => s.id !== story.id && s.region !== story.region).slice(0, 5);
  const moreList = sameRegion.length > 0 ? sameRegion : others;
  const moreTitle = sameRegion.length > 0 ? t('ui.shrMoreFrom', { name: story.region }) : t('ui.shrTabRelated');

  const side = (
    <View style={[styles.side, isWide ? styles.sideWide : null]}>
      <Panel padding={22} style={styles.sidePanel}>
        <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
          {t('web.shravan.listenHead').toUpperCase()}
        </AppText>
        {available ? (
          <>
            <WebButton
              kind="primary"
              icon={playing ? Square : Play}
              label={playing ? t('ui.shravanStop') : t('ui.storiesListen')}
              accessibilityLabel={`${playing ? t('ui.shravanStop') : t('ui.storiesListen')}: ${story.title}`}
              onPress={() => (playing ? void usePlaybackStore.getState().stop() : void startStory(story, lang))}
            />
            <View style={styles.timeRow} accessibilityLiveRegion="polite">
              <Equalizer active={playing} height={22} color={colors.primary} />
              <AppText variant="small" color="textSecondary" style={{ fontVariant: ['tabular-nums'] }}>
                {playing ? t('ui.shrPlayingNow', { time: clock(elapsed) }) : t('ui.shrAboutMin', { count: story.minutes })}
              </AppText>
            </View>
            <View style={styles.btnRow}>
              {playing ? <WebButton kind="quiet" icon={RotateCcw} label={t('ui.shrPlayAgain')} onPress={() => void startStory(story, lang)} /> : null}
              <WebButton kind="quiet" icon={Languages} label={LANGUAGE_NATIVE_NAMES[lang]} accessibilityLabel={`${t('ui.shrLanguage')}: ${LANGUAGE_NATIVE_NAMES[lang]}`} onPress={() => setLangOpen(true)} />
            </View>
            <AppText variant="small" color="textSecondary">
              {t('web.shravan.readAloudNote')}
            </AppText>
          </>
        ) : (
          <AppText variant="small" color="textSecondary">
            {t('web.shravan.noSpeech')}
          </AppText>
        )}
        {canCopy ? (
          <View style={[styles.shareBox, { borderTopColor: colors.separator }]}>
            <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(1.6) }}>
              {t('web.shravan.shareHead').toUpperCase()}
            </AppText>
            <WebButton
              kind="quiet"
              icon={copied ? Check : undefined}
              label={copied ? t('web.shravan.linkCopied') : t('web.shravan.copyLink')}
              onPress={() => {
                void navigator.clipboard
                  .writeText(window.location.href)
                  .then(() => setCopied(true))
                  .catch((error: unknown) => log.warn('could not copy the link', error));
              }}
            />
          </View>
        ) : null}
      </Panel>

      {moreList.length > 0 ? (
        <Panel padding={10}>
          <AppText display variant="subtitle" color="heading" role="heading" aria-level={2} style={styles.moreTitle}>
            {moreTitle}
          </AppText>
          {moreList.map((s) => (
            <StoryLinkRow key={s.id} story={s} onOpen={() => open(s.id)} />
          ))}
        </Panel>
      ) : null}
    </View>
  );

  return (
    <WebPage maxWidth={1180}>
      <Reveal>
        <WebButton kind="quiet" icon={Headphones} label={t('web.shravan.allStories')} onPress={() => router.push('/shravan' as never)} />
      </Reveal>
      <View style={[styles.layout, { flexDirection: isWide ? 'row' : 'column' }]}>
        {!isWide ? side : null}
        <View style={styles.article}>
          <Reveal delay={60}>
            <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2.4) }}>
              {`${t('ui.shrAudioStory')}${story.region ? `  ·  ${story.region}` : ''}`.toUpperCase()}
            </AppText>
            <AppText display variant="display" color="heading" role="heading" aria-level={1} style={isMobile ? styles.h1Mobile : styles.h1}>
              {story.title}
            </AppText>
            <View style={styles.metaRow}>
              <Clock3 size={16} color={colors.primary} />
              <AppText variant="bodyLarge" color="textSecondary">
                {t('ui.shrAboutMin', { count: story.minutes })}
              </AppText>
            </View>
          </Reveal>
          <Reveal delay={120}>
            <View style={[styles.picture, { height: isMobile ? 220 : 340 }]}>
              <StoryPicture story={story} artSize={120} />
            </View>
          </Reveal>
          <View style={styles.reading} accessibilityLabel={t('ui.shrTranscript')}>
            <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
              {t('web.shravan.storyTextHead').toUpperCase()}
            </AppText>
            {paragraphs.map((p, i) => (
              <AppText key={i} serif variant="bodyLarge" style={styles.paragraph}>
                {p}
              </AppText>
            ))}
          </View>
        </View>
        {isWide ? side : null}
      </View>
      <LanguageDialog visible={langOpen} value={lang} onPick={setPickedLang} onClose={() => setLangOpen(false)} />
    </WebPage>
  );
}

/* ------------------------------------------------------------------ player */

/** The story page is the player (same as the phone): with something playing this forwards to it, otherwise it explains and offers stories. */
export function PlayerWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const open = useOpenStory();
  const current = usePlaybackStore((s) => s.current);
  const { stories, loaded } = useStoryViews();
  if (current) return <Redirect href={{ pathname: '/shravan/[id]', params: { id: current.storyId } } as never} />;
  const suggestions = stories.slice(0, 4);
  return (
    <WebPage maxWidth={900}>
      <PageTop title={t('ui.shrNowPlaying')} back={false} />
      <WebEmpty
        icon={Headphones}
        title={t('ui.shrNothingPlaying')}
        body={`${t('ui.shrNothingPlayingBody')} ${t('web.shravan.playerHint')}`}
        actionLabel={t('ui.shrBrowse')}
        onAction={() => router.replace('/shravan' as never)}
      />
      {!loaded ? (
        <SkeletonLoader height={160} borderRadius={24} />
      ) : suggestions.length > 0 ? (
        <View style={styles.sectionGap}>
          <SectionHead title={t('web.shravan.suggested')} />
          <Panel padding={10}>
            {suggestions.map((s) => (
              <StoryLinkRow key={s.id} story={s} onOpen={() => open(s.id)} />
            ))}
          </Panel>
        </View>
      ) : null}
    </WebPage>
  );
}

/* ------------------------------------------------------------------ history */

/** Time listened, stories heard and a dated list; the data comes from the same local listening records as the phone. */
export function HistoryWebScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { isMobile } = useBreakpoint();
  const router = useRouter();
  const [rows, setRows] = useState<ListenRecord[] | null>(null);
  const { stories, lang } = useStoryViews(undefined, rows ? rows.map((r) => r.itemId) : undefined);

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

  const stats = useMemo(() => {
    const list = rows ?? [];
    return {
      time: list.reduce((n, r) => n + r.playedMs, 0),
      stories: new Set(list.map((r) => r.itemId)).size,
      done: list.filter((r) => r.completed).length,
    };
  }, [rows]);

  const groups = useMemo(() => {
    const map = new Map<string, ListenRecord[]>();
    for (const r of rows ?? []) {
      const day = new Date(r.startedAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      map.set(day, [...(map.get(day) ?? []), r]);
    }
    return [...map.entries()];
  }, [rows]);

  return (
    <WebPage maxWidth={1000}>
      <PageTop title={t('ui.shravanHistory')} subtitle={t('web.shravan.historyIntro')} />
      {rows === null ? (
        <View accessibilityRole="progressbar" accessibilityLabel={t('ui.shravanHistory')} style={styles.skeleton}>
          <SkeletonLoader height={110} borderRadius={24} />
          <SkeletonLoader height={220} borderRadius={24} />
        </View>
      ) : rows.length === 0 ? (
        <WebEmpty icon={History} title={t('ui.shravanHistoryEmpty')} actionLabel={t('ui.shrBrowse')} onAction={() => router.replace('/shravan' as never)} />
      ) : (
        <>
          <Grid columns={isMobile ? 1 : 3} gap={18}>
            <WebStat icon={Clock3} label={t('web.shravan.statTime')} value={clock(stats.time)} />
            <WebStat icon={Headphones} label={t('web.shravan.statStories')} value={String(stats.stories)} />
            <WebStat icon={Check} label={t('web.shravan.statDone')} value={String(stats.done)} />
          </Grid>
          {groups.map(([day, list]) => (
            <View key={day} style={styles.sectionGap}>
              <AppText variant="caption" weight="bold" color="textSecondary" role="heading" aria-level={2} style={{ letterSpacing: track(1.6) }}>
                {day.toUpperCase()}
              </AppText>
              <Panel padding={8}>
                {list.map((r, i) => {
                  const story = stories.find((s) => s.id === r.itemId);
                  const detail = `${new Date(r.startedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · ${t('web.shravan.playedFor', { time: clock(r.playedMs) })} · ${r.completed ? t('web.shravan.finished') : t('web.shravan.stoppedEarly')}`;
                  const body = (
                    <>
                      <View style={styles.thumb}>{story ? <StoryPicture story={story} artSize={34} /> : <View style={[styles.thumbBlank, { backgroundColor: colors.primarySoft }]} />}</View>
                      <View style={styles.flex}>
                        <AppText display variant="body" color="heading" numberOfLines={2} style={styles.rowTitle}>
                          {story?.title ?? t('web.shravan.notInLibrary')}
                        </AppText>
                        <AppText variant="caption" color="textSecondary">
                          {detail}
                        </AppText>
                      </View>
                      {r.completed ? <Check size={18} color={colors.primary} /> : null}
                    </>
                  );
                  const separator = i < list.length - 1 ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator } : null;
                  return story ? (
                    <WebPressable
                      key={r.id}
                      accessibilityRole="link"
                      accessibilityLabel={`${story.title}. ${detail}`}
                      onPress={() => {
                        void startStory(story, lang);
                        router.push({ pathname: '/shravan/[id]', params: { id: story.id } } as never);
                      }}
                      style={({ hovered, focused }) => [styles.linkRow, separator, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: -2 } as never)]}
                    >
                      {body}
                    </WebPressable>
                  ) : (
                    <View key={r.id} style={[styles.linkRow, separator]}>
                      {body}
                    </View>
                  );
                })}
              </Panel>
            </View>
          ))}
        </>
      )}
    </WebPage>
  );
}

/* ------------------------------------------------------------------ downloads */

/** Honest: stories are read aloud live by the browser, so there is nothing to download. */
export function DownloadsWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <WebPage maxWidth={900}>
      <PageTop title={t('ui.shrDownloadsTitle')} />
      <WebEmpty icon={Download} title={t('ui.shrDownloadsTitle')} body={`${t('ui.shrDownloadsEmpty')} ${t('web.shravan.dlWhy')}`} actionLabel={t('ui.shrBrowse')} onAction={() => router.replace('/shravan' as never)} />
    </WebPage>
  );
}

/* ------------------------------------------------------------------ location */

/**
 * Location-based Shravan does not exist yet (no reviewed story points), so no location is requested or used.
 * The page says so and offers the real alternative: the library grouped by the place each story belongs to.
 */
export function LocationWebScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { isMobile, isWide } = useBreakpoint();
  const open = useOpenStory();
  const { stories, loaded } = useStoryViews();
  const [place, setPlace] = useState<string | null>(null);
  const places = useMemo(() => {
    const map = new Map<string, StoryView[]>();
    for (const s of stories) if (s.region !== '') map.set(s.region, [...(map.get(s.region) ?? []), s]);
    return [...map.entries()];
  }, [stories]);
  const chosen = places.find(([name]) => name === place) ?? places[0];

  const info = (
    <Panel padding={24} style={styles.infoPanel}>
      <View style={[styles.infoDisc, { backgroundColor: colors.primarySoft }]}>
        <MapPin size={26} color={colors.primary} />
      </View>
      <AppText display variant="subtitle" color="heading">
        {t('ui.shrLocationSub')}
      </AppText>
      <AppText color="textSecondary">{t('ui.shrLocationBody')}</AppText>
      <AppText variant="small" color="textSecondary">
        {t('web.shravan.locNotUsed')}
      </AppText>
    </Panel>
  );

  return (
    <WebPage maxWidth={1100}>
      <PageTop title={t('ui.shrLocationTitle')} />
      <View style={[styles.layout, { flexDirection: isWide ? 'row' : 'column' }]}>
        <View style={isWide ? styles.locSide : undefined}>{info}</View>
        <View style={styles.flex}>
          <SectionHead title={t('web.shravan.byPlace')} subtitle={places.length > 0 ? t('web.shravan.locHow') : undefined} />
          {!loaded ? (
            <SkeletonLoader height={220} borderRadius={24} />
          ) : places.length === 0 ? (
            <AppText color="textSecondary">{t('ui.contentEmptyHint')}</AppText>
          ) : (
            <View style={styles.placeBox}>
              <View role="tablist" aria-label={t('web.shravan.byPlace')} style={styles.chips}>
                {places.map(([name, list]) => {
                  const active = chosen?.[0] === name;
                  return (
                    <WebPressable
                      key={name}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      onPress={() => setPlace(name)}
                      style={({ hovered, focused }) => [
                        styles.chip,
                        { backgroundColor: active ? colors.primary : hovered ? colors.primarySoft : colors.card, borderColor: active ? colors.primary : colors.separator },
                        focused && ({ outline: `2px solid ${colors.accent}`, outlineOffset: 2 } as never),
                      ]}
                    >
                      <AppText variant="small" weight="semibold" style={{ color: active ? colors.onPrimary : colors.primary }}>
                        {`${name} · ${t('web.shravan.placeCount', { count: list.length })}`}
                      </AppText>
                    </WebPressable>
                  );
                })}
              </View>
              {chosen ? (
                <Panel padding={10} style={isMobile ? undefined : styles.placeList}>
                  {chosen[1].map((s) => (
                    <StoryLinkRow key={s.id} story={s} onOpen={() => open(s.id)} />
                  ))}
                </Panel>
              ) : null}
            </View>
          )}
        </View>
      </View>
    </WebPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 2 },
  top: { gap: 18, alignItems: 'flex-start' },
  skeleton: { gap: 18 },
  sectionGap: { gap: 14 },
  layout: { gap: 40, alignItems: 'flex-start' },
  article: { flex: 1, minWidth: 0, gap: 28, width: '100%' },
  h1: { fontSize: 52, lineHeight: 66, marginTop: 6 },
  h1Mobile: { fontSize: 32, lineHeight: 44, marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  picture: { borderRadius: 28, overflow: 'hidden', width: '100%' },
  reading: { maxWidth: 680, gap: 18, width: '100%' },
  paragraph: { fontSize: 20, lineHeight: 34 },
  side: { width: '100%', gap: 22 },
  sideWide: { width: 340, flexShrink: 0 },
  sidePanel: { gap: 14 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shareBox: { gap: 10, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  moreTitle: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 16, cursor: 'pointer' as never },
  thumb: { width: 52, height: 52, borderRadius: 12, overflow: 'hidden', flexShrink: 0 },
  thumbBlank: { flex: 1 },
  rowTitle: { fontSize: 17, lineHeight: 24 },
  langRow: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, cursor: 'pointer' as never },
  infoPanel: { gap: 12 },
  infoDisc: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  locSide: { width: 360, flexShrink: 0 },
  placeBox: { gap: 18 },
  placeList: { maxWidth: 720 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' as never },
});
