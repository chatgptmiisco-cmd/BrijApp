import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Check, Clock3, History, Languages, MapPin, Play, SkipBack, SkipForward, Square } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { AUDIO_LANGUAGE_CHOICES, resolveAudioLanguage } from '@mera-braj/i18n';
import { withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { FilterChips, SearchField } from '@/components/discovery';
import { SkeletonLoader } from '@/components/Progress';
import { BhaktiLibrary } from '@/features/bhakti/BhaktiGalleryScreen';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { usePreferencesStore } from '@/stores/preferences-store';
import { artwork } from '@/theme/artwork';
import { storyArtworkKey } from '@/theme/artwork-keys';
import { GOLD_GRADIENT, GOLD_LABEL, GOLD_LINE } from '@/theme/devotional';
import { useTheme } from '@/theme/ThemeProvider';
import { webArtAny, storyIllustration, HERO_NAMES } from '@/web/artwork';
import { Arch } from '@/web/ui/Arch';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebDialog } from '@/web/ui/WebDialog';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { usePlaybackStore } from './playback-store';
import { clock, PlayDisc, startStory, useLastListen, useStoryViews } from './ShravanScreens';
import { filterStories, regionsOf, type StoryView } from './story-view';

/** A story's picture: its painting when it has one, otherwise a brand wash with its vector illustration. */
export function StoryPicture({ story, artSize = 110 }: { story: StoryView; artSize?: number }) {
  const { theme } = useTheme();
  const image = storyIllustration(story.id) ?? artwork(storyArtworkKey(story.id));
  if (image) return <Image source={image} contentFit="cover" accessible={false} style={StyleSheet.absoluteFill} />;
  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.center}>
        <Art name={story.art} width={artSize} onBrand />
      </View>
    </View>
  );
}

/** Animated level bars: they move only while a story is being read aloud, and sit still (and low) otherwise. */
export function Equalizer({ active, height = 34, color }: { active: boolean; height?: number; color: string }) {
  const heights = [0.5, 0.85, 0.6, 1, 0.7, 0.9, 0.55, 0.8, 0.45];
  return (
    <View style={[styles.eq, { height }]} accessible={false}>
      {heights.map((h, i) => (
        <View
          key={i}
          {...(active ? ({ dataSet: { mb: 'eq' } } as object) : {})}
          style={[styles.eqBar, { height: height * h, backgroundColor: color, opacity: active ? 1 : 0.4 }, active && ({ animationDelay: `${i * 110}ms`, animationDuration: `${0.9 + (i % 4) * 0.18}s` } as never)]}
        />
      ))}
    </View>
  );
}

export function useElapsedMs(startedMs: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedMs === null) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedMs]);
  return startedMs === null ? 0 : Math.max(0, now - startedMs);
}

function RoundControl({ icon: Icon, label, onPress, size = 52, disabled }: { icon: typeof Play; label: string; onPress: () => void; size?: number; disabled?: boolean }) {
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2, opacity: disabled ? 0.4 : 1 },
        { backgroundColor: hovered ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.32)' },
        { transitionProperty: 'background-color, transform', transitionDuration: '160ms', transform: [{ scale: hovered && !disabled ? 1.06 : 1 }] } as never,
        focused && ({ outline: '3px solid #FFFFFF', outlineOffset: 3 } as never),
      ]}
    >
      <Icon size={size * 0.4} color="#FFFFFF" />
    </WebPressable>
  );
}

function TabPills({ tab, onTab }: { tab: 'stories' | 'bhakti'; onTab: (t: 'stories' | 'bhakti') => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <TourTarget id="shravan.tabs">
      <View role="tablist" style={[styles.tabs, { backgroundColor: colors.primarySoft }]}>
        {(['stories', 'bhakti'] as const).map((k) => {
          const active = tab === k;
          return (
            <WebPressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onTab(k)}
              style={({ hovered, focused }) => [
                styles.tab,
                active && { backgroundColor: colors.primary },
                !active && hovered && { backgroundColor: colors.surface },
                focused && ({ outline: `2px solid ${colors.accent}`, outlineOffset: 2 } as never),
              ]}
            >
              <AppText weight="semibold" style={{ color: active ? colors.onPrimary : colors.primary }}>
                {t(k === 'stories' ? 'bhakti.tabStories' : 'bhakti.title')}
              </AppText>
            </WebPressable>
          );
        })}
      </View>
    </TourTarget>
  );
}

function AudioLanguageDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const value = usePreferencesStore((s) => s.audioLanguage);
  const set = usePreferencesStore((s) => s.setAudioLanguage);
  return (
    <WebDialog visible={visible} onClose={onClose} title={t('ui.audioLanguageTitle')} width={480}>
      <AppText variant="body" serif color="textSecondary">
        {t('ui.audioLanguageHint')}
      </AppText>
      {AUDIO_LANGUAGE_CHOICES.map((choice) => {
        const selected = choice === value;
        return (
          <WebPressable
            key={choice}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => set(choice)}
            style={({ hovered, focused }) => [
              styles.langRow,
              { backgroundColor: selected ? colors.primarySoft : hovered ? colors.surface : 'transparent', borderColor: selected ? colors.primary : colors.separator },
              focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
            ]}
          >
            <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
              {choice === 'app' ? t('ui.audioSameAsApp') : LANGUAGE_NATIVE_NAMES[choice]}
            </AppText>
            {selected ? <Check size={20} color={colors.primary} /> : null}
          </WebPressable>
        );
      })}
    </WebDialog>
  );
}

/** One story in the library: framed painting, title, region, length and a play control. */
function StoryTile({ story, lang, playing, onOpen, delay }: { story: StoryView; lang: ReturnType<typeof resolveAudioLanguage>; playing: boolean; onOpen: () => void; delay: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Reveal delay={delay}>
      <WebPressable
        accessibilityRole="link"
        accessibilityLabel={`${story.title}. ${t('ui.shrAboutMin', { count: story.minutes })}`}
        onPress={onOpen}
        style={({ hovered, focused }) => [
          styles.tile,
          { backgroundColor: colors.card, borderColor: playing ? colors.accent : colors.separator, borderWidth: playing ? 1.5 : StyleSheet.hairlineWidth },
          { transitionProperty: 'transform, box-shadow', transitionDuration: '220ms', transform: [{ translateY: hovered ? -3 : 0 }], boxShadow: hovered ? '0 18px 40px rgba(60,20,20,0.18)' : '0 6px 18px rgba(60,20,20,0.07)' } as never,
          focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 3 } as never),
        ]}
      >
        <View style={styles.tilePicture}>
          <StoryPicture story={story} artSize={64} />
        </View>
        <View style={styles.tileText}>
          <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(1.6) }} numberOfLines={1}>
            {story.region.toUpperCase()}
          </AppText>
          <AppText display variant="subtitle" color="heading" numberOfLines={2} style={{ fontSize: 21, lineHeight: 30 }}>
            {story.title}
          </AppText>
          <View style={styles.metaRow}>
            <Clock3 size={14} color={colors.primary} />
            <AppText variant="small" color="textSecondary">
              {t('ui.shrAboutMin', { count: story.minutes })}
            </AppText>
            {playing ? <Equalizer active height={16} color={colors.primary} /> : null}
          </View>
        </View>
        <PlayDisc story={story} lang={lang} size={48} onBrand={false} />
      </WebPressable>
    </Reveal>
  );
}

/** Concentric aarti rings behind the arch: fine gold lines that suggest a lamp's glow. Decorative only. */
function Halo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 400 400" pointerEvents="none">
      {[60, 100, 140, 180, 220].map((r, i) => (
        <Circle key={r} cx={200} cy={200} r={r} fill="none" stroke={GOLD_LINE} strokeWidth={1.2} opacity={0.5 - i * 0.08} strokeDasharray={i % 2 ? '2 8' : undefined} />
      ))}
    </Svg>
  );
}

/** A story as a card: its painting framed small over a blurred wash of itself (the paintings are small, so they are never enlarged). */
function StoryCard({ story, lang, playing, onOpen, delay }: { story: StoryView; lang: ReturnType<typeof resolveAudioLanguage>; playing: boolean; onOpen: () => void; delay: number }) {
  const { t } = useTranslation();
  const { colors, theme } = useTheme();
  const hires = storyIllustration(story.id);
  const image = hires ?? artwork(storyArtworkKey(story.id));
  return (
    <Reveal delay={delay}>
      <WebPressable
        accessibilityRole="link"
        accessibilityLabel={`${story.title}. ${t('ui.shrAboutMin', { count: story.minutes })}`}
        onPress={onOpen}
        style={({ hovered, focused }) => [
          styles.card,
          { backgroundColor: colors.card, borderColor: playing ? colors.accent : colors.separator, borderWidth: playing ? 1.5 : StyleSheet.hairlineWidth },
          { transitionProperty: 'transform, box-shadow', transitionDuration: '220ms', transform: [{ translateY: hovered ? -4 : 0 }], boxShadow: hovered ? '0 22px 48px rgba(40,20,50,0.22)' : '0 6px 18px rgba(40,20,50,0.08)' } as never,
          focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 3 } as never),
        ]}
      >
        <View style={styles.cardTop}>
          <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {hires ? (
            <Image source={hires} contentFit="cover" accessible={false} style={StyleSheet.absoluteFill} />
          ) : (
            <>
              {image ? <Image source={image} contentFit="cover" accessible={false} style={[StyleSheet.absoluteFill, { opacity: 0.8, filter: 'blur(26px) saturate(1.2)', transform: [{ scale: 1.4 }] } as never]} /> : null}
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14,4,28,0.28)' }]} />
              <View style={styles.cardFrame}>
                <StoryPicture story={story} artSize={64} />
              </View>
            </>
          )}
          <View style={styles.cardPlay}>
            <PlayDisc story={story} lang={lang} size={46} onBrand />
          </View>
        </View>
        <View style={styles.cardBody}>
          <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(1.6) }} numberOfLines={1}>
            {story.region.toUpperCase()}
          </AppText>
          <AppText display variant="subtitle" color="heading" numberOfLines={2} style={{ fontSize: 21, lineHeight: 29 }}>
            {story.title}
          </AppText>
          <View style={styles.metaRow}>
            <Clock3 size={14} color={colors.primary} />
            <AppText variant="small" color="textSecondary">
              {t('ui.shrAboutMin', { count: story.minutes })}
            </AppText>
            {playing ? <Equalizer active height={16} color={colors.primary} /> : null}
          </View>
        </View>
      </WebPressable>
    </Reveal>
  );
}

/** The stories after the one in the room, so discovery sits next to playback. */
function UpNext({ stories, lang, onOpen }: { stories: StoryView[]; lang: ReturnType<typeof resolveAudioLanguage>; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.upNext}>
      <AppText variant="caption" weight="bold" style={{ color: GOLD_LINE, letterSpacing: track(3) }}>
        {t('web.upNext').toUpperCase()}
      </AppText>
      {stories.map((st) => (
        <WebPressable
          key={st.id}
          accessibilityRole="link"
          accessibilityLabel={st.title}
          onPress={() => onOpen(st.id)}
          style={({ hovered, focused }) => [
            styles.upRow,
            { backgroundColor: hovered ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)' },
            focused && ({ outline: '2px solid #FFFFFF', outlineOffset: 2 } as never),
          ]}
        >
          <View style={styles.upThumb}>
            <StoryPicture story={st} artSize={34} />
          </View>
          <View style={styles.flex}>
            <AppText variant="small" serif numberOfLines={2} style={{ color: '#FFFFFF', fontSize: 16, lineHeight: 22 }}>
              {st.title}
            </AppText>
            <AppText variant="caption" style={{ color: 'rgba(255,255,255,0.7)' }} numberOfLines={1}>
              {st.region} · {t('ui.shrAboutMin', { count: st.minutes })}
            </AppText>
          </View>
          <PlayDisc story={st} lang={lang} size={38} onBrand />
        </WebPressable>
      ))}
    </View>
  );
}

/**
 * Browser Brij Shravan: a "listening room". The featured (or currently playing) story sits in a dark, theme-washed hall
 * with its painting in a temple arch, large play/stop and previous/next controls, a live elapsed clock and level bars.
 * Playback is the app's own speech playback (play and stop only: the voice is read aloud by the browser/phone, so there
 * is no seek bar, and none is pretended). Below: tabs, search, regions, continue listening and the story library.
 */
export function ShravanWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, theme, language } = useTheme();
  const { isMobile, isWide, columns } = useBreakpoint();
  const last = useLastListen();
  const { stories, loaded, lang, hasMore, loadMore } = useStoryViews(undefined, last ? [last.itemId] : undefined);
  const current = usePlaybackStore((s) => s.current);
  const audioPref = usePreferencesStore((s) => s.audioLanguage);
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const [tab, setTab] = useState<'stories' | 'bhakti'>('stories');
  const [langOpen, setLangOpen] = useState(false);
  const elapsed = useElapsedMs(current?.startedMs ?? null);
  const filtering = query.trim() !== '' || region !== '';
  useEffect(() => {
    if (filtering && hasMore) loadMore();
  }, [filtering, hasMore, loadMore]);

  const shown = filterStories(stories, query, region);
  const playingStory = current ? stories.find((s) => s.id === current.storyId) : undefined;
  const focus: StoryView | undefined = playingStory ?? (filtering ? shown[0] : stories[0]);
  const regionOptions = [{ value: '', label: t('ui.historyAll') }, ...regionsOf(stories).map((r) => ({ value: r, label: r }))];
  const recentStory = last ? stories.find((s) => s.id === last.itemId) : undefined;
  const open = (id: string) => router.push({ pathname: '/shravan/[id]', params: { id } } as never);
  const index = focus ? stories.findIndex((s) => s.id === focus.id) : -1;
  const step = (d: number) => {
    if (stories.length === 0 || index < 0) return;
    const next = stories[(index + d + stories.length) % stories.length];
    if (next) void startStory(next, lang);
  };
  const isPlaying = !!focus && current?.storyId === focus.id;
  const upNext = focus ? [1, 2, 3, 4].map((d) => stories[(index + d) % Math.max(stories.length, 1)]).filter((x, i, arr): x is StoryView => !!x && x.id !== focus.id && arr.findIndex((y) => y?.id === x.id) === i) : [];
  const focusImage = focus ? (storyIllustration(focus.id) ?? artwork(storyArtworkKey(focus.id))) : null;
  const roomImage = webArtAny(HERO_NAMES.shravan);

  if (tab === 'bhakti') {
    return (
      <View style={styles.bhakti}>
        <BhaktiLibrary
          top={() => (
            <View style={styles.bhaktiTop}>
              <TabPills tab={tab} onTab={setTab} />
            </View>
          )}
        />
      </View>
    );
  }

  const links = focus ? (
    <>
      <WebButton kind="glass" icon={Languages} label={t('web.spokenIn', { language: LANGUAGE_NATIVE_NAMES[resolveAudioLanguage(audioPref, language)] })} onPress={() => setLangOpen(true)} />
      <WebButton kind="glass" label={t('ui.shrOpenPlayer')} onPress={() => open(focus.id)} />
      <TourTarget id="shravan.history">
        <WebButton kind="glass" icon={History} label={t('ui.shravanHistory')} onPress={() => router.push('/shravan/history' as never)} />
      </TourTarget>
      <GuideHelpButton tourId="shravan" onHero />
    </>
  ) : null;
  const archW = isMobile ? 170 : 200;
  const room: ReactNode = (
    <View style={[styles.room, { borderRadius: isMobile ? 24 : 36 }]}>
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {roomImage ? <Image source={roomImage} contentFit="cover" accessible={false} style={[StyleSheet.absoluteFill, { opacity: 0.85 }]} /> : null}
      {!roomImage && focusImage ? (
        <Image source={focusImage} contentFit="cover" accessible={false} style={[StyleSheet.absoluteFill, { opacity: 0.5, filter: 'blur(46px) saturate(1.3)', transform: [{ scale: 1.5 }] } as never]} />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(18,8,44,0.58)' }]} />
      <LinearGradient colors={['rgba(14,4,30,0)', 'rgba(14,4,30,0.6)']} style={StyleSheet.absoluteFill} />
      {!isMobile ? (
        <View style={styles.halo} pointerEvents="none">
          <Halo size={560} />
        </View>
      ) : null}
      <View style={[styles.roomRow, { padding: isMobile ? 22 : 40, flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 24 : 40 }]}>
        {focus ? (
          <Reveal>
            <Arch width={archW} height={Math.round(archW * 1.3)}>
              <StoryPicture story={focus} artSize={120} />
            </Arch>
          </Reveal>
        ) : null}
        <View style={styles.roomText}>
          <Reveal delay={80}>
            <AppText variant="caption" weight="bold" style={{ color: GOLD_LINE, letterSpacing: track(3) }}>
              {(isPlaying ? t('web.playingNow') : t('ui.shrFeatured')).toUpperCase()}
              {focus ? `  ·  ${focus.region.toUpperCase()}` : ''}
            </AppText>
          </Reveal>
          {focus ? (
            <>
              <Reveal delay={140}>
                <AppText display variant="display" role="heading" aria-level={1} style={{ color: '#FFFFFF', fontSize: isMobile ? 30 : 46, lineHeight: isMobile ? 40 : 58 }}>
                  {focus.title}
                </AppText>
              </Reveal>
              <Reveal delay={200}>
                <View style={styles.timeRow}>
                  <Equalizer active={isPlaying} color={GOLD_LINE} />
                  <AppText variant="bodyLarge" style={{ color: 'rgba(255,255,255,0.9)', fontVariant: ['tabular-nums'] }}>
                    {isPlaying ? `${clock(elapsed)}  ·  ${t('ui.shrAboutMin', { count: focus.minutes })}` : t('ui.shrAboutMin', { count: focus.minutes })}
                  </AppText>
                </View>
              </Reveal>
              <Reveal delay={260} style={styles.controls}>
                <RoundControl icon={SkipBack} label={t('web.previousStory')} onPress={() => step(-1)} disabled={stories.length < 2} />
                <WebPressable
                  accessibilityRole="button"
                  accessibilityLabel={`${isPlaying ? t('ui.shravanStop') : t('ui.storiesListen')}: ${focus.title}`}
                  onPress={() => (isPlaying ? void usePlaybackStore.getState().stop() : void startStory(focus, lang))}
                  style={({ hovered, focused }) => [
                    styles.big,
                    { transitionProperty: 'transform, box-shadow', transitionDuration: '180ms', transform: [{ scale: hovered ? 1.06 : 1 }], boxShadow: hovered ? '0 14px 36px rgba(0,0,0,0.45)' : '0 8px 24px rgba(0,0,0,0.35)' } as never,
                    focused && ({ outline: '3px solid #FFFFFF', outlineOffset: 3 } as never),
                  ]}
                >
                  <LinearGradient colors={GOLD_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  <View>{isPlaying ? <Square size={28} color={GOLD_LABEL} fill={GOLD_LABEL} /> : <Play size={30} color={GOLD_LABEL} fill={GOLD_LABEL} />}</View>
                </WebPressable>
                <RoundControl icon={SkipForward} label={t('web.nextStory')} onPress={() => step(1)} disabled={stories.length < 2} />
              </Reveal>
              {!isWide ? <Reveal delay={320} style={styles.roomLinks}>{links}</Reveal> : null}
            </>
          ) : (
            <AppText display variant="display" style={{ color: '#FFFFFF' }}>
              {t('web.shravanListening')}
            </AppText>
          )}
        </View>
        {isWide && focus ? (
          <Reveal delay={200} style={styles.upWrap}>
            {upNext.length > 0 ? <UpNext stories={upNext} lang={lang} onOpen={open} /> : null}
            <View style={styles.roomLinks}>{links}</View>
          </Reveal>
        ) : null}
      </View>
    </View>
  );

  return (
    <WebPage>
      {room}
      <GuideOffer tourId="shravan" />

      <View style={styles.block}>
        <View style={styles.controlsBar}>
          <TabPills tab={tab} onTab={setTab} />
          {stories.length > 6 ? (
            <View style={styles.search}>
              <SearchField pill value={query} onChangeText={setQuery} placeholder={t('ui.shrSearch')} clearLabel={t('ui.clearSearch')} />
            </View>
          ) : null}
        </View>
        {regionOptions.length > 2 ? <FilterChips tall options={regionOptions} value={region} onChange={setRegion} label={t('ui.shrRegions')} /> : null}
      </View>

      {!loaded ? <SkeletonLoader height={240} borderRadius={28} /> : null}

      {recentStory && last ? (
        <Panel padding={20}>
          <WebPressable
            accessibilityRole="link"
            accessibilityLabel={`${t('ui.shrRecent')}: ${recentStory.title}`}
            onPress={() => open(recentStory.id)}
            style={({ hovered, focused }) => [styles.recent, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never)]}
          >
            <View style={styles.recentThumb}>
              <StoryPicture story={recentStory} artSize={48} />
            </View>
            <View style={styles.flex}>
              <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
                {t('ui.shrRecent').toUpperCase()}
              </AppText>
              <AppText display variant="subtitle" color="heading" numberOfLines={2}>
                {recentStory.title}
              </AppText>
              <AppText variant="small" color="textSecondary">
                {t('ui.shrListened', { time: clock(last.playedMs) })}
              </AppText>
            </View>
            <PlayDisc story={recentStory} lang={lang} size={52} onBrand={false} />
          </WebPressable>
        </Panel>
      ) : null}

      <View style={styles.block}>
        <SectionHead title={t('ui.shrMoreBrij')} subtitle={t('web.shravanResults', { count: shown.length })} />
        {shown.length > 0 ? (
          <Grid columns={isMobile ? 1 : columns >= 4 ? 3 : 2} gap={isMobile ? 14 : 22}>
            {shown.map((s, i) =>
              isMobile ? (
                <StoryTile key={s.id} story={s} lang={lang} playing={current?.storyId === s.id} delay={Math.min(i, 6) * 60} onOpen={() => open(s.id)} />
              ) : (
                <StoryCard key={s.id} story={s} lang={lang} playing={current?.storyId === s.id} delay={Math.min(i, 6) * 60} onOpen={() => open(s.id)} />
              ),
            )}
          </Grid>
        ) : loaded ? (
          <AppText color="textSecondary">{stories.length === 0 ? t('ui.contentEmptyHint') : t('ui.shrNoMatch')}</AppText>
        ) : null}
        {hasMore ? <WebButton kind="quiet" label={t('bhakti.showMore')} onPress={loadMore} /> : null}
      </View>

      <Panel padding={0}>
        <WebPressable
          accessibilityRole="link"
          accessibilityLabel={t('ui.shrLocationTitle')}
          onPress={() => router.push('/shravan/location' as never)}
          style={({ hovered, focused }) => [styles.location, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: -2 } as never)]}
        >
          <View style={[styles.locationDisc, { backgroundColor: withAlpha(colors.accent, 0.2) }]}>
            <MapPin size={26} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <AppText display variant="subtitle" color="heading">
              {t('ui.shrLocationTitle')}
            </AppText>
            <AppText variant="small" color="textSecondary">
              {t('ui.shrLocationSub')}
            </AppText>
          </View>
        </WebPressable>
      </Panel>
      <AudioLanguageDialog visible={langOpen} onClose={() => setLangOpen(false)} />
    </WebPage>
  );
}

const styles = StyleSheet.create({
  block: { gap: 20 },
  flex: { flex: 1, gap: 2 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  eq: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  eqBar: { width: 5, borderRadius: 3 },
  room: { overflow: 'hidden', minHeight: 420, justifyContent: 'center' },
  halo: { position: 'absolute', left: -120, top: -60, opacity: 0.9 },
  upWrap: { width: 330, flexShrink: 0, gap: 20 },
  upNext: { gap: 10 },
  upRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 18, cursor: 'pointer' as never },
  upThumb: { width: 52, height: 52, borderRadius: 12, overflow: 'hidden' },
  card: { borderRadius: 26, overflow: 'hidden', cursor: 'pointer' as never },
  cardTop: { height: 168, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardFrame: { width: 116, height: 116, borderRadius: 20, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(240,210,140,0.85)' },
  cardPlay: { position: 'absolute', right: 14, bottom: 12 },
  cardBody: { padding: 18, gap: 4 },
  roomRow: { alignItems: 'center' },
  roomText: { flex: 1, gap: 18, minWidth: 0, alignItems: 'flex-start' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 4 },
  round: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, cursor: 'pointer' as never },
  big: { width: 76, height: 76, borderRadius: 38, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' as never },
  roomLinks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 6 },
  controlsBar: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  search: { flexGrow: 1, flexBasis: 280, maxWidth: 520 },
  tabs: { flexDirection: 'row', borderRadius: 999, padding: 4, alignSelf: 'flex-start' },
  tab: { minHeight: 44, paddingHorizontal: 22, borderRadius: 999, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' as never },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 20, padding: 14, paddingRight: 20, borderRadius: 24, cursor: 'pointer' as never },
  tilePicture: { width: 112, height: 112, borderRadius: 18, overflow: 'hidden' },
  tileText: { flex: 1, gap: 4, minWidth: 0 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 6, borderRadius: 18, cursor: 'pointer' as never },
  recentThumb: { width: 84, height: 84, borderRadius: 16, overflow: 'hidden' },
  location: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 24, borderRadius: 24, cursor: 'pointer' as never },
  locationDisc: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  langRow: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, cursor: 'pointer' as never },
  bhakti: { flex: 1, width: '100%', maxWidth: 900, alignSelf: 'center' },
  bhaktiTop: { paddingTop: 16 },
});
