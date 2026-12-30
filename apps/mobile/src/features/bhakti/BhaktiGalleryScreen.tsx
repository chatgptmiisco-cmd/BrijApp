import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { LayoutGrid, Library, List } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { FormInput } from '@/components/FormInput';
import { PageHeader } from '@/components/PageHeader';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState, ErrorState } from '@/components/States';
import { BrijLoader } from '@/components/BrijLoader';
import { useTheme } from '@/theme/ThemeProvider';
import { GuideHelpButton } from '../guide/GuideHelpButton';
import { GuideOffer } from '../guide/GuideOffer';
import { TourTarget } from '../guide/TourTarget';
import { fetchLookups, fetchPrayersPage, fetchTracksPage, type Lookups, type PageFilters } from './bhakti-api';
import { PrayerCard, PrayerRow, TrackCard, TrackRow } from './BhaktiCards';
import { MiniPlayer, MINI_PLAYER_SPACE, trackFrom, useVariantLabel } from './BhaktiPlayerUI';
import { type Track } from './bhakti-player';
import { letterOf, localized, type Composition } from './bhakti-logic';
import { usePaged } from './use-paged';

const open = (id: string) => ({ pathname: '/bhakti/[id]', params: { id } }) as unknown as Href;

type Mode = 'recordings' | 'prayers';
type Voice = 'ai' | 'human';
/** What the list draws: an A to Z letter, a prayer or a recording. */
type Entry =
  | { kind: 'letter'; key: string; letter: string }
  | { kind: 'prayer'; key: string; comp: Composition }
  | { kind: 'track'; key: string; track: Track; list: Track[]; index: number };

/** Typed text, applied to the server query only after a short pause so it does not fetch on every keystroke. */
function useDebounced(value: string, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function ViewToggle({ grid, onChange }: { grid: boolean; onChange: (grid: boolean) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const btn = (on: boolean, isGrid: boolean) => (
    <PressableScale
      onPress={() => onChange(isGrid)}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={isGrid ? t('bhakti.gridView') : t('bhakti.listView')}
      style={[styles.toggle, { backgroundColor: on ? colors.primary : colors.primarySoft }]}
    >
      {isGrid ? <LayoutGrid size={18} color={on ? colors.onPrimary : colors.primary} /> : <List size={18} color={on ? colors.onPrimary : colors.primary} />}
    </PressableScale>
  );
  return <View style={styles.toggles}>{btn(grid, true)}{btn(!grid, false)}</View>;
}

/**
 * The library. Nothing is loaded all at once: each tab asks the server for ten rows, and the next ten when the list is scrolled
 * near its end. Only the open tab fetches; changing the search or the voice starts that tab again from the first ten.
 * Recordings show as a grid of artwork cards or a list; prayers as artwork cards or an A to Z list with a letter rail.
 */
export function BhaktiLibrary({ top }: { top: (count: string | undefined) => ReactNode }) {
  const { t } = useTranslation();
  const { language, colors } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const variantLabel = useVariantLabel();
  const listRef = useRef<FlatList<Entry>>(null);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [lookupError, setLookupError] = useState<'unavailable' | 'network' | null>(null);
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'prayers' ? 'prayers' : 'recordings');
  const [voice, setVoice] = useState<Voice>('ai');
  const [recGrid, setRecGrid] = useState(true);
  const [prayCards, setPrayCards] = useState(true);
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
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
  // Titles exist in English, Hindi and Gujarati; Hinglish readers are filed under the English titles.
  const sortLang = language === 'hinglish' ? 'en' : language;
  const prayerFilters: PageFilters = { query: q, sort: prayCards ? 'priority' : 'title', lang: sortLang };
  const recFilters: PageFilters = { query: q, voice };
  const prayers = usePaged<Composition>(`p|${q}|${prayCards}|${language}`, ready && mode === 'prayers', (o) => fetchPrayersPage(prayerFilters, o));
  const recs = usePaged<{ id: string; track: Track }>(`r|${q}|${voice}|${language}`, ready && mode === 'recordings', async (o) => {
    const r = await fetchTracksPage(recFilters, o);
    return r.ok ? { ok: true, data: { total: r.data.total, items: r.data.items.map((row) => ({ id: row.audio.id, track: trackFrom(row, language, lookups?.deities, variantLabel) })) } } : r;
  });
  const active = mode === 'prayers' ? prayers : recs;
  const twoColumns = mode === 'recordings' ? recGrid : prayCards;
  const cardWidth = Math.floor((width - screenPadding * 2 - spacing.md) / 2);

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
  const letters = useMemo(() => entries.flatMap((e, i) => (e.kind === 'letter' ? [{ letter: e.letter, index: i }] : [])), [entries]);
  const showRail = mode === 'prayers' && !prayCards && letters.length > 1;

  // The page header stays pinned above the list (like the other pages); only the controls below it scroll with the content.
  const pinned = top(!active.loading && !active.error && active.total > 0 ? t(mode === 'prayers' ? 'bhakti.count' : 'bhakti.trackCount', { n: active.total }) : undefined);
  const header = (
    <View style={styles.listHead}>
      {lookups ? (
        <>
          <TourTarget id="bhakti.switch">
          <View style={[styles.switch, { backgroundColor: colors.primarySoft }]}>
            {(['recordings', 'prayers'] as const).map((m) => (
              <PressableScale key={m} onPress={() => setMode(m)} accessibilityRole="button" accessibilityState={{ selected: mode === m }} style={[styles.seg, mode === m && { backgroundColor: colors.primary }]}>
                <AppText weight="semibold" style={{ color: mode === m ? colors.onPrimary : colors.primary }}>{t(`bhakti.${m}`)}</AppText>
              </PressableScale>
            ))}
          </View>
          </TourTarget>
          <TourTarget id="bhakti.search">
            <FormInput label={t('bhakti.searchLabel')} placeholder={t('bhakti.search')} value={query} onChangeText={setQuery} />
          </TourTarget>
          <View style={styles.controls}>
            {mode === 'recordings' ? (
              <TourTarget id="bhakti.voice">
              <View style={styles.voices}>
                {(['ai', 'human'] as const).map((v) => (
                  <PressableScale key={v} onPress={() => setVoice(v)} accessibilityRole="button" accessibilityState={{ selected: voice === v }} style={[styles.chip, { backgroundColor: voice === v ? colors.primary : colors.primarySoft }]}>
                    <AppText variant="small" weight="semibold" style={{ color: voice === v ? colors.onPrimary : colors.primary }}>{t(v === 'ai' ? 'bhakti.aiVoice' : 'bhakti.humanVoice')}</AppText>
                  </PressableScale>
                ))}
              </View>
              </TourTarget>
            ) : (
              <AppText variant="small" color="textSecondary">{!prayers.loading && !prayers.error && prayers.total > 0 ? t('bhakti.count', { n: prayers.total }) : ''}</AppText>
            )}
            <TourTarget id="bhakti.view">
              <ViewToggle grid={mode === 'recordings' ? recGrid : prayCards} onChange={mode === 'recordings' ? setRecGrid : setPrayCards} />
            </TourTarget>
          </View>
        </>
      ) : null}
    </View>
  );

  const error = lookupError ?? active.error;
  const empty = error ? (
    <ErrorState
      title={t('bhakti.errorTitle')}
      body={error === 'unavailable' ? t('bhakti.unavailable') : t('bhakti.errorBody')}
      onRetry={() => {
        setLookupError(null);
        setAttempt((n) => n + 1);
        active.retry();
      }}
    />
  ) : active.loading || !lookups ? (
    <BrijLoader />
  ) : (
    <EmptyState icon={Library} title={t('bhakti.emptyTitle')} body={t('bhakti.emptyBody')} />
  );

  return (
    <View style={styles.fill}>
      <AppScreen scroll={false} padded={false}>
        <View style={styles.pinned}>{pinned}</View>
        <View style={styles.fill}>
        <FlatList
          // The number of columns cannot change on a live list, so each layout gets its own list.
          key={`${mode}-${twoColumns ? 2 : 1}-${mode === 'prayers' ? prayCards : recGrid}`}
          ref={listRef}
          data={entries}
          numColumns={twoColumns ? 2 : 1}
          columnWrapperStyle={twoColumns ? styles.column : undefined}
          keyExtractor={(e) => e.key}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          renderItem={({ item: e }) => {
            if (e.kind === 'letter') {
              return (
                <View style={[styles.letter, { backgroundColor: colors.background }]}>
                  <AppText weight="bold" serif style={{ color: colors.primary }} accessibilityRole="header">{e.letter}</AppText>
                </View>
              );
            }
            if (e.kind === 'track') return recGrid ? <TrackCard track={e.track} queue={e.list} index={e.index} width={cardWidth} /> : <TrackRow track={e.track} queue={e.list} index={e.index} />;
            const go = () => router.push(open(e.comp.id));
            return prayCards ? <PrayerCard comp={e.comp} deity={deityName(e.comp.deity)} lang={language} width={cardWidth} onPress={go} /> : <PrayerRow comp={e.comp} lang={language} onPress={go} />;
          }}
          ItemSeparatorComponent={twoColumns ? Gap : mode === 'recordings' ? Gap : undefined}
          onEndReached={active.loadMore}
          onEndReachedThreshold={0.6}
          onScrollToIndexFailed={(info) => listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true })}
          ListFooterComponent={active.loadingMore ? <ActivityIndicator color={colors.primary} style={styles.more} /> : undefined}
          contentContainerStyle={styles.listPad}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
        {showRail ? (
          <View style={styles.rail} accessibilityLabel={t('bhakti.sectionLetters')}>
            {letters.map((l) => (
              <PressableScale key={l.letter} onPress={() => listRef.current?.scrollToIndex({ index: l.index, animated: true })} accessibilityRole="button" accessibilityLabel={l.letter} hitSlop={6} style={styles.railKey}>
                <AppText variant="caption" weight="semibold" style={{ color: colors.primary }}>{l.letter}</AppText>
              </PressableScale>
            ))}
          </View>
        ) : null}
        </View>
      </AppScreen>
      <MiniPlayer />
    </View>
  );
}

/** The stand-alone library page (opened from a link): its own header, with the number of items under it. */
export function BhaktiGalleryScreen() {
  const { t } = useTranslation();
  return (
    <BhaktiLibrary
      top={(count) => (
        <>
          <PageHeader title={t('bhakti.title')} path={t('modules.shravan.name')} subtitle={count} trailing={<GuideHelpButton tourId="bhakti" />} />
          <GuideOffer tourId="bhakti" />
        </>
      )}
    />
  );
}

const Gap = () => <View style={{ height: spacing.md }} />;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pinned: { gap: spacing.md, paddingHorizontal: screenPadding, paddingBottom: spacing.sm },
  listHead: { gap: spacing.md, paddingBottom: spacing.md },
  listPad: { paddingHorizontal: screenPadding, paddingTop: spacing.sm, paddingBottom: MINI_PLAYER_SPACE + spacing.xl },
  column: { gap: spacing.md },
  more: { paddingVertical: spacing.lg },
  switch: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
  seg: { flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voices: { flexDirection: 'row', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, minHeight: 40, borderRadius: radius.pill, justifyContent: 'center' },
  toggles: { flexDirection: 'row', gap: spacing.xs },
  toggle: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  letter: { paddingTop: spacing.md, paddingBottom: spacing.xs },
  rail: { position: 'absolute', right: 2, top: 0, bottom: 0, justifyContent: 'center', paddingVertical: spacing.xl },
  railKey: { minWidth: 22, minHeight: 22, alignItems: 'center', justifyContent: 'center' },
});
