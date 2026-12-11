import { useRouter, type Href } from 'expo-router';
import { Library } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { FormInput } from '@/components/FormInput';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { EmptyState, ErrorState } from '@/components/States';
import { BrijLoader } from '@/components/BrijLoader';
import { RoundBack } from '@/features/presence/town-ui';
import { useTheme } from '@/theme/ThemeProvider';
import { artworkUrl, fetchCatalogue, type Catalogue } from './bhakti-api';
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
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const art = artworkUrl(c.artworkPath);
  const first = c.audio[0];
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
        {first ? (
          <View style={styles.meta}>
            <StatusPill label={`${formatDuration(first.durationMs)}${c.audio.length > 1 ? ` · ${c.audio.length}` : ''}`} tone={first.status === 'published' ? 'success' : 'neutral'} />
            {first.status !== 'published' ? <StatusPill label={t('bhakti.draft')} tone="warning" /> : null}
          </View>
        ) : (
          <AppText variant="caption" color="textSecondary">{t('bhakti.noAudio')}</AppText>
        )}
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
  const shown = useMemo(() => (data ? filterCompositions(data.compositions, { query, category, deity }) : []), [data, query, category, deity]);
  // each filter's counts ignore its own dimension so a chip never shows 0 because of itself
  const catCounts = useMemo(() => (data ? countBy(filterCompositions(data.compositions, { query, category: 'all', deity }), 'category') : {}), [data, query, deity]);
  const deityCounts = useMemo(() => (data ? countBy(filterCompositions(data.compositions, { query, category, deity: 'all' }), 'deity') : {}), [data, query, category]);
  const label = (opts: LabelledOption[] | undefined, id: string) => localized(opts?.find((o) => o.id === id)?.label, language) ?? '';

  return (
    <AppScreen gap={spacing.md}>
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
          <FormInput label={t('bhakti.searchLabel')} placeholder={t('bhakti.search')} value={query} onChangeText={setQuery} />
          <FilterChips options={data.categories} counts={catCounts} value={category} onChange={setCategory} allLabel={`${t('bhakti.category')}: ${t('bhakti.all')}`} lang={language} accessibilityLabel={t('bhakti.category')} />
          <FilterChips options={data.deities} counts={deityCounts} value={deity} onChange={setDeity} allLabel={`${t('bhakti.deity')}: ${t('bhakti.all')}`} lang={language} accessibilityLabel={t('bhakti.deity')} />
          <AppText variant="caption" color="textSecondary">{t('bhakti.count', { n: shown.length })}</AppText>
          {shown.length === 0 ? (
            <EmptyState icon={Library} title={t('bhakti.emptyTitle')} body={t('bhakti.emptyBody')} />
          ) : (
            shown.map((c) => <Row key={c.id} c={c} cat={label(data.categories, c.category)} deity={label(data.deities, c.deity)} lang={language} />)
          )}
        </>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  chips: { gap: spacing.xs, paddingVertical: spacing.xs },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, minHeight: 40, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, alignItems: 'center' },
  tile: { width: 64, height: 64, borderRadius: radius.md },
  mono: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 2 },
});
