import { useRouter, type Href } from 'expo-router';
import { Library, Pause, Play } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { FormInput } from '@/components/FormInput';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState, ErrorState } from '@/components/States';
import { BrijLoader } from '@/components/BrijLoader';
import { RoundBack } from '@/features/presence/town-ui';
import { useTheme } from '@/theme/ThemeProvider';
import { artworkUrl, fetchCatalogue, type Catalogue } from './bhakti-api';
import { MiniPlayer, MINI_PLAYER_SPACE, tracksOf, useVariantLabel } from './BhaktiPlayerUI';
import { useBhaktiPlayer, type Track } from './bhakti-player';
import { countBy, filterCompositions, formatDuration, localized, type Composition, type LabelledOption } from './bhakti-logic';

type State = { status: 'loading' } | { status: 'error'; reason: 'unavailable' | 'network' } | { status: 'ready'; data: Catalogue };

const open = (id: string) => ({ pathname: '/bhakti/[id]', params: { id } }) as unknown as Href;

function FilterChips({ options, counts, value, onChange, allLabel, lang, accessibilityLabel }: {
  options: LabelledOption[]; counts: Record<string, number>; value: string; onChange: (v: string) => void; allLabel: string; lang: string; accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  const shown = options.filter((o) => (counts[o.id] ?? 0) > 0);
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

/** The library: every composition comes from Supabase (published rows for everyone; drafts only in development builds with the preview key). */
export function BhaktiGalleryScreen() {
  const { t } = useTranslation();
  const { language } = useTheme();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [deity, setDeity] = useState('all');
  const [mode, setMode] = useState<'recordings' | 'prayers'>('recordings');

  const { colors } = useTheme();
  const variantLabel = useVariantLabel();
  const player = useBhaktiPlayer();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void fetchCatalogue().then((r) => {
      if (live) setState(r.ok ? { status: 'ready', data: r.data } : { status: 'error', reason: r.reason });
    });
    return () => {
      live = false;
    };
  }, [attempt]);
  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  const data = state.status === 'ready' ? state.data : null;
  // Recordings lists only what can be played; Prayers lists every prayer text, with no audio information.
  const pool = useMemo(() => (data ? (mode === 'recordings' ? data.compositions.filter((c) => c.audio.length > 0) : data.compositions) : []), [data, mode]);
  const shown = useMemo(() => filterCompositions(pool, { query, category, deity }), [pool, query, category, deity]);
  // each filter's counts ignore its own dimension so a chip never shows 0 because of itself
  const catCounts = useMemo(() => countBy(filterCompositions(pool, { query, category: 'all', deity }), 'category'), [pool, query, deity]);
  const deityCounts = useMemo(() => countBy(filterCompositions(pool, { query, category, deity: 'all' }), 'deity'), [pool, query, category]);
  const tracks = useMemo(() => (data ? shown.flatMap((c) => tracksOf(c, language, data.deities, variantLabel)) : []), [data, shown, language, variantLabel]);
  const real = useMemo(() => tracks.filter((x) => x.real), [tracks]);
  const synthetic = useMemo(() => tracks.filter((x) => !x.real), [tracks]);
  const label = (opts: LabelledOption[] | undefined, id: string) => localized(opts?.find((o) => o.id === id)?.label, language) ?? '';

  return (
    <View style={styles.fill}>
    <AppScreen gap={spacing.md} contentStyle={{ paddingBottom: MINI_PLAYER_SPACE + spacing.lg }}>
      <View style={styles.head}>
        <RoundBack />
        <View style={styles.grow}>
          <AppText variant="title" display accessibilityRole="header">{t('bhakti.title')}</AppText>
          <AppText variant="small" serif color="textSecondary">{t('bhakti.sub')}</AppText>
        </View>
      </View>

      {state.status === 'loading' ? <BrijLoader /> : null}
      {state.status === 'error' ? (
        <ErrorState
          title={t('bhakti.errorTitle')}
          body={state.reason === 'unavailable' ? t('bhakti.unavailable') : t('bhakti.errorBody')}
          onRetry={retry}
        />
      ) : null}
      {data && data.compositions.length === 0 ? <EmptyState icon={Library} title={t('bhakti.noneTitle')} body={t('bhakti.noneBody')} /> : null}
      {data && data.compositions.length > 0 ? (
        <>
          <View style={[styles.switch, { backgroundColor: colors.primarySoft }]}>
            {(['recordings', 'prayers'] as const).map((m) => (
              <PressableScale key={m} onPress={() => setMode(m)} accessibilityRole="button" accessibilityState={{ selected: mode === m }} style={[styles.seg, mode === m && { backgroundColor: colors.primary }]}>
                <AppText weight="semibold" style={{ color: mode === m ? colors.onPrimary : colors.primary }}>{t(`bhakti.${m}`)}</AppText>
              </PressableScale>
            ))}
          </View>
          <FormInput label={t('bhakti.searchLabel')} placeholder={t('bhakti.search')} value={query} onChangeText={setQuery} />
          <FilterChips options={data.categories} counts={catCounts} value={category} onChange={setCategory} allLabel={`${t('bhakti.category')}: ${t('bhakti.all')}`} lang={language} accessibilityLabel={t('bhakti.category')} />
          <FilterChips options={data.deities} counts={deityCounts} value={deity} onChange={setDeity} allLabel={`${t('bhakti.deity')}: ${t('bhakti.all')}`} lang={language} accessibilityLabel={t('bhakti.deity')} />
          {mode === 'prayers' ? (
            <>
              <AppText variant="caption" color="textSecondary">{t('bhakti.count', { n: shown.length })}</AppText>
              {shown.length === 0 ? (
                <EmptyState icon={Library} title={t('bhakti.emptyTitle')} body={t('bhakti.emptyBody')} />
              ) : (
                shown.map((c) => <Row key={c.id} c={c} cat={label(data.categories, c.category)} deity={label(data.deities, c.deity)} lang={language} />)
              )}
            </>
          ) : tracks.length === 0 ? (
            <EmptyState icon={Library} title={t('bhakti.emptyTitle')} body={t('bhakti.emptyBody')} />
          ) : (
            <>
              {[{ title: t('bhakti.realRecordings'), list: real }, { title: t('bhakti.computerVoices'), list: synthetic }].map((g) =>
                g.list.length === 0 ? null : (
                  <View key={g.title} style={styles.group}>
                    <View style={styles.countRow}>
                      <View style={styles.grow}>
                        <AppText weight="semibold" accessibilityRole="header">{g.title}</AppText>
                        <AppText variant="caption" color="textSecondary">{t('bhakti.trackCount', { n: g.list.length })}</AppText>
                      </View>
                      <PressableScale onPress={() => player.playQueue(g.list, 0)} accessibilityRole="button" accessibilityLabel={`${g.title}: ${t('bhakti.playAll')}`} style={[styles.playAll, { backgroundColor: colors.primary }]}>
                        <Play size={16} color={colors.onPrimary} fill={colors.onPrimary} />
                        <AppText variant="small" weight="semibold" style={{ color: colors.onPrimary }}>{t('bhakti.playAll')}</AppText>
                      </PressableScale>
                    </View>
                    {g.list.map((tr, i) => <TrackRow key={tr.id} track={tr} queue={g.list} index={i} />)}
                  </View>
                ),
              )}
              {synthetic.length > 0 ? <AppText variant="caption" color="textSecondary">{t('bhakti.synthetic')}</AppText> : null}
            </>
          )}
        </>
      ) : null}
    </AppScreen>
    <MiniPlayer />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  fill: { flex: 1 },
  group: { gap: spacing.sm },
  switch: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
  seg: { flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  rowPlay: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  playAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, minHeight: 40, borderRadius: radius.pill },
  chips: { gap: spacing.xs, paddingVertical: spacing.xs },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, minHeight: 40, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, alignItems: 'center' },
  tile: { width: 64, height: 64, borderRadius: radius.md },
  mono: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 2 },
});
