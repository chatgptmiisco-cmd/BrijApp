import { useRouter, type Href } from 'expo-router';
import { Library, Pause, Play } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { FormInput } from '@/components/FormInput';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState, ErrorState } from '@/components/States';
import { BrijLoader } from '@/components/BrijLoader';
import { RoundBack } from '@/features/presence/town-ui';
import { useTheme } from '@/theme/ThemeProvider';
import { artworkUrl, fetchLookups, fetchPrayersPage, fetchTracksPage, type Lookups, type PageFilters } from './bhakti-api';
import { MiniPlayer, MINI_PLAYER_SPACE, trackFrom, useVariantLabel } from './BhaktiPlayerUI';
import { useBhaktiPlayer, type Track } from './bhakti-player';
import { formatDuration, localized, type Composition, type LabelledOption } from './bhakti-logic';
import { usePaged } from './use-paged';

const open = (id: string) => ({ pathname: '/bhakti/[id]', params: { id } }) as unknown as Href;

type Mode = 'recordings' | 'prayers';
/** What the list draws: a section title, a prayer row or a recording row. */
type Entry =
  | { kind: 'header'; key: string; title: string; list: Track[] }
  | { kind: 'prayer'; key: string; comp: Composition }
  | { kind: 'track'; key: string; track: Track; list: Track[]; index: number };

function FilterChips({ options, value, onChange, allLabel, lang, accessibilityLabel }: {
  options: LabelledOption[]; value: string; onChange: (v: string) => void; allLabel: string; lang: string; accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  const shown = options;
  const all = [{ id: 'all', text: allLabel }, ...shown.map((o) => ({ id: o.id, text: localized(o.label, lang) ?? o.id }))];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel={accessibilityLabel}>
      {all.map((o) => {
        const on = value === o.id;
        return (
          <PressableScale
            key={o.id}
            onPress={() => onChange(o.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.chip, { backgroundColor: on ? colors.primary : colors.primarySoft }]}
          >
            <AppText variant="small" weight="medium" style={{ color: on ? colors.onPrimary : colors.primary }}>{o.text}</AppText>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

function Row({ c, cat, deity, lang }: { c: Composition; cat: string; deity: string; lang: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const art = artworkUrl(c.artworkPath);
  const title = localized(c.title, lang) ?? c.id;
  return (
    <PressableScale onPress={() => router.push(open(c.id))} accessibilityRole="button" accessibilityLabel={title} style={[styles.row, { backgroundColor: colors.card }]}>
      {art ? (
        <Image source={{ uri: art }} style={styles.tile} accessibilityIgnoresInvertColors />
      ) : (
        <View style={[styles.tile, styles.mono, { backgroundColor: colors.primarySoft }]}>
          <AppText variant="title" display style={{ color: colors.primary }}>{(deity || title).trim().charAt(0)}</AppText>
        </View>
      )}
      <View style={styles.body}>
        <AppText weight="semibold" numberOfLines={2}>{title}</AppText>
        <AppText variant="small" color="textSecondary" numberOfLines={1}>{[cat, deity].filter(Boolean).join(' · ')}</AppText>
      </View>
    </PressableScale>
  );
}

/** One playable recording in the Recordings section. */
function TrackRow({ track, queue, index }: { track: Track; queue: Track[]; index: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const player = useBhaktiPlayer();
  const on = player.queue[player.index]?.id === track.id;
  return (
    <PressableScale
      onPress={() => (on ? player.toggle() : player.playQueue(queue, index))}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${track.title}, ${track.subtitle}: ${on && player.playing ? t('bhajan.playing') : t('bhajan.play')}`}
      style={[styles.row, { backgroundColor: on ? colors.primarySoft : colors.card }]}
    >
      {track.artworkUri ? (
        <Image source={{ uri: track.artworkUri }} style={styles.tile} accessibilityIgnoresInvertColors />
      ) : (
        <View style={[styles.tile, styles.mono, { backgroundColor: colors.primarySoft }]}>
          <AppText variant="title" display style={{ color: colors.primary }}>{track.title.trim().charAt(0)}</AppText>
        </View>
      )}
      <View style={styles.body}>
        <AppText weight="semibold" numberOfLines={2}>{track.title}</AppText>
        <AppText variant="small" color="textSecondary" numberOfLines={1}>{track.subtitle}</AppText>
        <AppText variant="caption" color="textSecondary">{formatDuration(track.variant.durationMs)}</AppText>
      </View>
      <View style={[styles.rowPlay, { backgroundColor: colors.primary }]}>
        {on && player.playing ? <Pause size={20} color={colors.onPrimary} fill={colors.onPrimary} /> : <Play size={20} color={colors.onPrimary} fill={colors.onPrimary} />}
      </View>
    </PressableScale>
  );
}

/** Typed text, applied to the server query only after a short pause so it does not fetch on every keystroke. */
function useDebounced(value: string, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/**
 * The library. Nothing is loaded all at once: each tab asks the server for ten rows, and the next ten when the list is scrolled
 * near its end. Only the open tab fetches; changing the search or a filter starts that tab again from the first ten.
 */
export function BhaktiGalleryScreen() {
  const { t } = useTranslation();
  const { language, colors } = useTheme();
  const variantLabel = useVariantLabel();
  const player = useBhaktiPlayer();
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [lookupError, setLookupError] = useState<'unavailable' | 'network' | null>(null);
  const [mode, setMode] = useState<Mode>('recordings');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [deity, setDeity] = useState('all');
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

  const filters: PageFilters = { query: q, category, deity };
  const fkey = `${q}|${category}|${deity}`;
  const ready = lookups !== null;
  const prayers = usePaged<Composition>(`p|${fkey}`, ready && mode === 'prayers', (o) => fetchPrayersPage(filters, o));
  const recs = usePaged<{ id: string; track: Track }>(`r|${fkey}|${language}`, ready && mode === 'recordings', async (o) => {
    const r = await fetchTracksPage(filters, o);
    return r.ok ? { ok: true, data: { total: r.data.total, items: r.data.items.map((row) => ({ id: row.audio.id, track: trackFrom(row, language, lookups?.deities, variantLabel) })) } } : r;
  });
  const active = mode === 'prayers' ? prayers : recs;

  const label = (opts: LabelledOption[] | undefined, id: string) => localized(opts?.find((o) => o.id === id)?.label, language) ?? '';
  const entries = useMemo<Entry[]>(() => {
    if (mode === 'prayers') return prayers.items.map((c) => ({ kind: 'prayer', key: c.id, comp: c }));
    const tracks = recs.items.map((r) => r.track);
    const out: Entry[] = [];
    let section: Track[] = [];
    let last: boolean | null = null;
    tracks.forEach((tr) => {
      if (tr.real !== last) {
        last = tr.real;
        section = tracks.filter((x) => x.real === tr.real);
        out.push({ kind: 'header', key: `h-${tr.real}`, title: tr.real ? t('bhakti.realRecordings') : t('bhakti.computerVoices'), list: section });
      }
      out.push({ kind: 'track', key: tr.id, track: tr, list: section, index: section.indexOf(tr) });
    });
    return out;
  }, [mode, prayers.items, recs.items, t]);

  const header = (
    <View style={styles.listHead}>
      <View style={styles.head}>
        <RoundBack />
        <View style={styles.grow}>
          <AppText variant="title" display accessibilityRole="header">{t('bhakti.title')}</AppText>
          <AppText variant="small" serif color="textSecondary">{t('bhakti.sub')}</AppText>
        </View>
      </View>
      {lookups ? (
        <>
          <View style={[styles.switch, { backgroundColor: colors.primarySoft }]}>
            {(['recordings', 'prayers'] as const).map((m) => (
              <PressableScale key={m} onPress={() => setMode(m)} accessibilityRole="button" accessibilityState={{ selected: mode === m }} style={[styles.seg, mode === m && { backgroundColor: colors.primary }]}>
                <AppText weight="semibold" style={{ color: mode === m ? colors.onPrimary : colors.primary }}>{t(`bhakti.${m}`)}</AppText>
              </PressableScale>
            ))}
          </View>
          <FormInput label={t('bhakti.searchLabel')} placeholder={t('bhakti.search')} value={query} onChangeText={setQuery} />
          <FilterChips options={lookups.categories} value={category} onChange={setCategory} allLabel={`${t('bhakti.category')}: ${t('bhakti.all')}`} lang={language} accessibilityLabel={t('bhakti.category')} />
          <FilterChips options={lookups.deities} value={deity} onChange={setDeity} allLabel={`${t('bhakti.deity')}: ${t('bhakti.all')}`} lang={language} accessibilityLabel={t('bhakti.deity')} />
          {!active.loading && !active.error && active.total > 0 ? (
            <AppText variant="caption" color="textSecondary">{t(mode === 'prayers' ? 'bhakti.count' : 'bhakti.trackCount', { n: active.total })}</AppText>
          ) : null}
        </>
      ) : null}
    </View>
  );

  const error = lookupError ?? active.error;
  const body = !lookups && !lookupError ? <BrijLoader /> : null;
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
  ) : active.loading || body ? (
    <BrijLoader />
  ) : (
    <EmptyState icon={Library} title={t('bhakti.emptyTitle')} body={t('bhakti.emptyBody')} />
  );

  return (
    <View style={styles.fill}>
      <AppScreen scroll={false} padded={false}>
        <FlatList
          data={entries}
          keyExtractor={(e) => e.key}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          renderItem={({ item: e }) => {
            if (e.kind === 'header') {
              return (
                <View style={styles.sectionHead}>
                  <AppText weight="semibold" accessibilityRole="header" style={styles.grow}>{e.title}</AppText>
                  <PressableScale onPress={() => player.playQueue(e.list, 0)} accessibilityRole="button" accessibilityLabel={`${e.title}: ${t('bhakti.playAll')}`} style={[styles.playAll, { backgroundColor: colors.primary }]}>
                    <Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />
                    <AppText variant="small" weight="semibold" style={{ color: colors.onPrimary }}>{t('bhakti.playAll')}</AppText>
                  </PressableScale>
                </View>
              );
            }
            if (e.kind === 'track') return <TrackRow track={e.track} queue={e.list} index={e.index} />;
            return <Row c={e.comp} cat={label(lookups?.categories, e.comp.category)} deity={label(lookups?.deities, e.comp.deity)} lang={language} />;
          }}
          ItemSeparatorComponent={Gap}
          onEndReached={active.loadMore}
          onEndReachedThreshold={0.6}
          ListFooterComponent={active.loadingMore ? <ActivityIndicator color={colors.primary} style={styles.more} /> : undefined}
          contentContainerStyle={styles.listPad}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </AppScreen>
      <MiniPlayer />
    </View>
  );
}

const Gap = () => <View style={{ height: spacing.sm }} />;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  fill: { flex: 1 },
  listHead: { gap: spacing.md, paddingBottom: spacing.md },
  listPad: { paddingHorizontal: screenPadding, paddingTop: spacing.sm, paddingBottom: MINI_PLAYER_SPACE + spacing.xl },
  more: { paddingVertical: spacing.lg },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  switch: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
  seg: { flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  playAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, minHeight: 40, borderRadius: radius.pill },
  chips: { gap: spacing.xs, paddingVertical: spacing.xs },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, minHeight: 40, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, alignItems: 'center' },
  rowPlay: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 64, height: 64, borderRadius: radius.md },
  mono: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
});
