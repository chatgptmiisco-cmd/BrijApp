import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { LayoutGrid, Library, List, Pause, Play, Search, SkipForward, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebPage } from '@/web/ui/WebPage';
import { WebPageHead } from '@/web/ui/WebPageHead';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { fetchLookups, fetchPrayersPage, fetchTracksPage, type Lookups, type PageFilters } from './bhakti-api';
import { letterOf, localized, type Composition } from './bhakti-logic';
import { useBhaktiPlayer, type Track } from './bhakti-player';
import { PrayerCard, PrayerRow, TrackCard, TrackRow } from './BhaktiCards';
import { Art, trackFrom, useVariantLabel } from './BhaktiPlayerUI';
import { usePaged } from './use-paged';

const openPrayer = (id: string) => ({ pathname: '/bhakti/[id]', params: { id } }) as unknown as Href;
const playerRoute = { pathname: '/bhakti/player' } as unknown as Href;
const GAP = 20;

type Mode = 'recordings' | 'prayers';
type Voice = 'ai' | 'human';
type Entry =
  | { kind: 'letter'; key: string; letter: string }
  | { kind: 'prayer'; key: string; comp: Composition }
  | { kind: 'track'; key: string; track: Track; list: Track[]; index: number };

function useDebounced(value: string, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function Pill({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.pill,
        { backgroundColor: on ? colors.primary : hovered ? colors.primarySoft : colors.card, borderColor: on ? colors.primary : colors.separator },
        focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
      ]}
    >
      <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.text }}>{label}</AppText>
    </WebPressable>
  );
}

function IconToggle({ on, label, onPress, children }: { on: boolean; label: string; onPress: () => void; children: (color: string) => React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.iconBtn,
        { backgroundColor: on ? colors.primary : hovered ? colors.primarySoft : colors.card, borderColor: on ? colors.primary : colors.separator },
        focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
      ]}
    >
      {children(on ? colors.onPrimary : colors.primary)}
    </WebPressable>
  );
}

/** The side panel on wide screens: what is playing, with the same controls as the phone's mini player and a way into the full player. */
function NowPlayingPanel() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const s = useBhaktiPlayer();
  const track = s.queue[s.index];
  return (
    <Panel padding={20} style={styles.aside}>
      <AppText variant="caption" weight="bold" color="textSecondary">{t('bhakti.nowPlaying').toUpperCase()}</AppText>
      {track ? (
        <>
          <View style={styles.artBox}>
            <Art uri={track.artworkUri} size={200} letter={track.title.trim().charAt(0)} />
          </View>
          <AppText display variant="title" color="heading" numberOfLines={3}>{track.title}</AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={2}>{s.failed ? t('bhakti.audioLoadFailed') : s.loading ? t('bhakti.audioLoading') : track.subtitle}</AppText>
          <View style={[styles.bar, { backgroundColor: colors.separator }]}>
            <View style={[styles.barFill, { width: `${s.duration > 0 ? Math.min(100, (s.position / s.duration) * 100) : 0}%`, backgroundColor: colors.primary }]} />
          </View>
          <View style={styles.controls}>
            <IconToggle on label={s.playing ? t('bhajan.playing') : t('bhajan.play')} onPress={s.toggle}>
              {(c) => (s.playing ? <Pause size={20} color={c} fill={c} /> : <Play size={20} color={c} fill={c} />)}
            </IconToggle>
            <IconToggle on={false} label={t('bhakti.next')} onPress={s.next}>{(c) => <SkipForward size={20} color={c} />}</IconToggle>
            <IconToggle on={false} label={t('bhakti.stop')} onPress={s.close}>{(c) => <X size={20} color={c} />}</IconToggle>
          </View>
          <WebButton kind="quiet" label={t('web.bhakti.openPlayer')} onPress={() => router.push(playerRoute)} />
        </>
      ) : (
        <AppText color="textSecondary">{t('web.bhakti.asideEmpty')}</AppText>
      )}
    </Panel>
  );
}

/**
 * Bhakti Sangrah library for tablet and desktop: the same server queries as the phone library, laid out as a responsive card grid
 * (or list) with the search and filters in one panel and, on wide screens, the player beside it. No loading logic differs.
 */
export function BhaktiWebLibrary() {
  const { t } = useTranslation();
  const { language, colors } = useTheme();
  const router = useRouter();
  const { isWide, isMobile } = useBreakpoint();
  const variantLabel = useVariantLabel();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [lookupError, setLookupError] = useState<'unavailable' | 'network' | null>(null);
  const [mode, setMode] = useState<Mode>(params.mode === 'prayers' ? 'prayers' : 'recordings');
  const [voice, setVoice] = useState<Voice>('ai');
  const [recGrid, setRecGrid] = useState(true);
  const [prayCards, setPrayCards] = useState(true);
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [width, setWidth] = useState(0);
  const q = useDebounced(query, 350);

  useEffect(() => {
    let live = true;
    void fetchLookups().then((r) => {
      if (!live) return;
      if (r.ok) setLookups(r.data);
      else setLookupError(r.reason);
    });
    return () => {
      live = false;
    };
  }, [attempt]);

  const ready = lookups !== null;
  const sortLang = language === 'hinglish' ? 'en' : language;
  const prayerFilters: PageFilters = { query: q, sort: prayCards ? 'priority' : 'title', lang: sortLang };
  const recFilters: PageFilters = { query: q, voice };
  const prayers = usePaged<Composition>(`p|${q}|${prayCards}|${language}`, ready && mode === 'prayers', (o) => fetchPrayersPage(prayerFilters, o));
  const recs = usePaged<{ id: string; track: Track }>(`r|${q}|${voice}|${language}`, ready && mode === 'recordings', async (o) => {
    const r = await fetchTracksPage(recFilters, o);
    return r.ok ? { ok: true, data: { total: r.data.total, items: r.data.items.map((row) => ({ id: row.audio.id, track: trackFrom(row, language, lookups?.deities, variantLabel) })) } } : r;
  });
  const active = mode === 'prayers' ? prayers : recs;
  const cards = mode === 'recordings' ? recGrid : prayCards;

  const deityName = (id: string) => localized(lookups?.deities.find((d) => d.id === id)?.label, language) ?? '';
  const entries = useMemo<Entry[]>(() => {
    if (mode === 'recordings') {
      const list = recs.items.map((r) => r.track);
      return list.map((track, index) => ({ kind: 'track', key: track.id, track, list, index }));
    }
    if (prayCards) return prayers.items.map((c) => ({ kind: 'prayer', key: c.id, comp: c }));
    const out: Entry[] = [];
    let last = '';
    prayers.items.forEach((c) => {
      const letter = letterOf(c, sortLang);
      if (letter !== last) {
        last = letter;
        out.push({ kind: 'letter', key: `l-${letter}`, letter });
      }
      out.push({ kind: 'prayer', key: c.id, comp: c });
    });
    return out;
  }, [mode, prayCards, recs.items, prayers.items, sortLang]);

  // Cells are measured from the container so artwork keeps a steady size at every width.
  const minCell = cards ? (isMobile ? 150 : 210) : 380;
  const cols = Math.max(1, Math.floor((width + GAP) / (minCell + GAP)));
  const cell = width > 0 ? Math.floor((width - GAP * (cols - 1)) / cols) : 0;

  const error = lookupError ?? active.error;
  const count = !active.loading && !active.error && active.total > 0 ? t(mode === 'prayers' ? 'bhakti.count' : 'bhakti.trackCount', { n: active.total }) : undefined;

  const render = (e: Entry) => {
    if (e.kind === 'letter') {
      return (
        <View key={e.key} style={[styles.letter, { width: '100%', borderBottomColor: colors.separator }]}>
          <AppText weight="bold" serif style={{ color: colors.primary }} accessibilityRole="header">{e.letter}</AppText>
        </View>
      );
    }
    if (e.kind === 'track') {
      return (
        <View key={e.key} style={{ width: cell }}>
          {recGrid ? <TrackCard track={e.track} queue={e.list} index={e.index} width={cell} /> : <TrackRow track={e.track} queue={e.list} index={e.index} />}
        </View>
      );
    }
    const go = () => router.push(openPrayer(e.comp.id));
    return (
      <View key={e.key} style={{ width: cell }}>
        {prayCards ? <PrayerCard comp={e.comp} deity={deityName(e.comp.deity)} lang={language} width={cell} onPress={go} /> : <PrayerRow comp={e.comp} lang={language} onPress={go} />}
      </View>
    );
  };

  return (
    <WebPage maxWidth={1360} contentStyle={styles.page}>
      <WebPageHead kicker={t('modules.shravan.name')} title={t('bhakti.title')} lead={t('web.bhakti.lead')} />
      <View style={isWide ? styles.split : styles.stack}>
        <View style={styles.main}>
          <Panel padding={20} style={styles.controlsPanel}>
            {lookups ? (
              <>
                <View style={styles.row}>
                  <Pill on={mode === 'recordings'} label={t('bhakti.recordings')} onPress={() => setMode('recordings')} />
                  <Pill on={mode === 'prayers'} label={t('bhakti.prayers')} onPress={() => setMode('prayers')} />
                </View>
                <View style={[styles.search, { backgroundColor: colors.background, borderColor: colors.separator }]}>
                  <Search size={18} color={colors.textSecondary} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t('bhakti.search')}
                    placeholderTextColor={colors.textSecondary}
                    accessibilityLabel={t('bhakti.searchLabel')}
                    autoCorrect={false}
                    style={[styles.input, { color: colors.text, fontFamily: fontFamilyFor(language, 'regular') }, { outlineStyle: 'none' } as never]}
                  />
                </View>
                <View style={[styles.row, styles.between]}>
                  {mode === 'recordings' ? (
                    <View style={styles.row}>
                      {(['ai', 'human'] as const).map((v) => (
                        <Pill key={v} on={voice === v} label={t(v === 'ai' ? 'bhakti.aiVoice' : 'bhakti.humanVoice')} onPress={() => setVoice(v)} />
                      ))}
                    </View>
                  ) : (
                    <View />
                  )}
                  <View style={styles.row}>
                    {count ? <AppText variant="small" color="textSecondary">{count}</AppText> : null}
                    <IconToggle on={cards} label={t('bhakti.gridView')} onPress={() => (mode === 'recordings' ? setRecGrid(true) : setPrayCards(true))}>
                      {(c) => <LayoutGrid size={18} color={c} />}
                    </IconToggle>
                    <IconToggle on={!cards} label={t('bhakti.listView')} onPress={() => (mode === 'recordings' ? setRecGrid(false) : setPrayCards(false))}>
                      {(c) => <List size={18} color={c} />}
                    </IconToggle>
                  </View>
                </View>
              </>
            ) : null}
          </Panel>

          {error ? (
            <WebEmpty
              icon={Library}
              title={t('bhakti.errorTitle')}
              body={error === 'unavailable' ? t('bhakti.unavailable') : t('bhakti.errorBody')}
              actionLabel={t('common.retry')}
              onAction={() => {
                setLookupError(null);
                setAttempt((n) => n + 1);
                active.retry();
              }}
            />
          ) : active.loading || !lookups ? (
            <ActivityIndicator color={colors.primary} style={styles.spinner} />
          ) : entries.length === 0 ? (
            <WebEmpty icon={Library} title={t('bhakti.emptyTitle')} body={t('bhakti.emptyBody')} />
          ) : (
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} style={styles.cells}>
              {width > 0 ? entries.map(render) : null}
            </View>
          )}
          {active.loadingMore ? <ActivityIndicator color={colors.primary} /> : null}
          {!error && !active.loading && active.items.length < active.total && !active.loadingMore ? (
            <View style={styles.more}>
              <WebButton kind="quiet" label={t('bhakti.showMore')} onPress={active.loadMore} />
            </View>
          ) : null}
        </View>
        {isWide ? (
          <View style={[styles.sideCol, { position: 'sticky', top: 16 } as never]}>
            <NowPlayingPanel />
          </View>
        ) : null}
      </View>
    </WebPage>
  );
}

const styles = StyleSheet.create({
  page: { gap: 28 },
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  stack: { gap: 20 },
  main: { flex: 1, minWidth: 0, gap: 20 },
  sideCol: { width: 320, flexShrink: 0 },
  aside: { gap: 12 },
  artBox: { alignItems: 'center' },
  bar: { height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 4 },
  controls: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  controlsPanel: { gap: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  between: { justifyContent: 'space-between' },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center', cursor: 'pointer' as never },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' as never },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 52 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  letter: { paddingTop: 12, paddingBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  spinner: { marginVertical: 40 },
  more: { alignItems: 'center' },
});
