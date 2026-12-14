import { useLocalSearchParams } from 'expo-router';
import { Pause, Play } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { EmptyState } from '@/components/States';
import { RoundBack } from '@/features/presence/town-ui';
import { useTheme } from '@/theme/ThemeProvider';
import { cachedCatalogue, fetchCatalogue, fetchDetail } from './bhakti-api';
import { MiniPlayer, MINI_PLAYER_SPACE, tracksOf, useVariantLabel } from './BhaktiPlayerUI';
import { useBhaktiPlayer, type Track } from './bhakti-player';
import { formatDuration, localized, type Composition, type CompositionDetail } from './bhakti-logic';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="small" weight="semibold" color="textSecondary" accessibilityRole="header">{title.toUpperCase()}</AppText>
      {children}
    </View>
  );
}

function AudioBlock({ comp }: { comp: Composition }) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const label = useVariantLabel();
  const player = useBhaktiPlayer();
  const tracks = tracksOf(comp, language, cachedCatalogue()?.deities, label);
  if (tracks.length === 0) return <AppText color="textSecondary">{t('bhakti.noAudio')}</AppText>;
  const group = (title: string, list: Track[]) =>
    list.length === 0 ? null : (
      <View style={styles.gap}>
        <AppText variant="small" weight="semibold" color="textSecondary" accessibilityRole="header">{title}</AppText>
        {list.map((tr) => {
          const i = tracks.indexOf(tr);
          const on = player.queue[player.index]?.id === tr.id;
          return (
            <PressableScale key={tr.id} onPress={() => (on ? player.toggle() : player.playQueue(tracks, i))} accessibilityRole="button" accessibilityState={{ selected: on }}
              accessibilityLabel={`${tr.subtitle}: ${on && player.playing ? t('bhajan.playing') : t('bhajan.play')}`}
              style={[styles.variant, { backgroundColor: on ? colors.primarySoft : colors.card, borderColor: on ? colors.primary : colors.separator }]}>
              <View style={[styles.disc, { backgroundColor: colors.primary }]}>
                {on && player.playing ? <Pause size={18} color={colors.onPrimary} fill={colors.onPrimary} /> : <Play size={18} color={colors.onPrimary} fill={colors.onPrimary} />}
              </View>
              <View style={styles.grow}>
                <AppText weight="semibold" numberOfLines={1}>{label(tr.variant)}</AppText>
                <AppText variant="caption" color="textSecondary">{formatDuration(tr.variant.durationMs)}</AppText>
              </View>
              {tr.variant.status !== 'published' ? <StatusPill label={t('bhakti.draft')} tone="warning" /> : null}
            </PressableScale>
          );
        })}
      </View>
    );
  const real = tracks.filter((x) => x.real);
  const synth = tracks.filter((x) => !x.real);
  return (
    <View style={styles.gap}>
      {group(t('bhakti.realRecordings'), real)}
      {group(t('bhakti.computerVoices'), synth)}
      {synth.length > 0 ? <AppText variant="caption" color="textSecondary">{t('bhakti.synthetic')}</AppText> : null}
      {real.map((x) => x.variant.attribution).filter((v, i, a) => v && a.indexOf(v) === i).map((v) => <AppText key={v} variant="caption" color="textSecondary">{v}</AppText>)}
    </View>
  );
}

export function BhaktiDetailScreen() {
  const { t } = useTranslation();
  const { language } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [comp, setComp] = useState<Composition | null | undefined>(() => cachedCatalogue()?.compositions.find((c) => c.id === id));
  const [detail, setDetail] = useState<CompositionDetail | null>(null);
  const cats = cachedCatalogue();
  useEffect(() => {
    let live = true;
    if (comp === undefined) {
      void fetchCatalogue().then((r) => live && setComp(r.ok ? (r.data.compositions.find((c) => c.id === id) ?? null) : null));
    }
    void fetchDetail(String(id)).then((r) => live && r.ok && setDetail(r.data));
    return () => {
      live = false;
    };
  }, [id, comp]);

  const catLabel = useMemo(() => localized(cats?.categories.find((o) => o.id === comp?.category)?.label, language), [cats, comp, language]);
  const deityLabel = useMemo(() => localized(cats?.deities.find((o) => o.id === comp?.deity)?.label, language), [cats, comp, language]);

  if (comp === null) {
    return (
      <AppScreen><View style={styles.head}><RoundBack /></View><EmptyState title={t('bhakti.notFound')} body="" /></AppScreen>
    );
  }
  if (!comp) return <AppScreen><View style={styles.head}><RoundBack /></View></AppScreen>;
  const description = localized(detail?.description, language);
  const meaning = localized(detail?.meaning, language);
  return (
    <View style={styles.fill}>
    <AppScreen gap={spacing.lg} contentStyle={{ paddingBottom: MINI_PLAYER_SPACE + spacing.lg }}>
      <View style={styles.head}>
        <RoundBack />
        <View style={styles.grow}>
          <AppText variant="title" display accessibilityRole="header">{localized(comp.title, language) ?? comp.id}</AppText>
          <View style={styles.meta}>
            {catLabel ? <StatusPill label={catLabel} tone="primary" dot={false} /> : null}
            {deityLabel ? <StatusPill label={deityLabel} tone="neutral" dot={false} /> : null}
          </View>
        </View>
      </View>
      {description ? <AppText color="textSecondary">{description}</AppText> : null}
      <Section title={t('bhakti.recordings')}><AudioBlock key={comp.id} comp={comp} /></Section>
      <Section title={t('bhakti.prayerText')}>
        {detail?.textOriginal ? <AppText serif selectable style={styles.prayer}>{detail.textOriginal}</AppText> : <AppText color="textSecondary">{detail?.entryKind === 'generic_collection' ? t('bhakti.noTextGeneric') : detail?.entryKind === 'instrumental_or_silent' ? t('bhakti.noTextSilent') : t('bhakti.noText')}</AppText>}
        {detail?.textOriginal && detail.entryKind === 'naam_unit' ? <AppText variant="caption" color="textSecondary">{t('bhakti.naamUnit')}</AppText> : null}
        {detail?.textOriginal && !detail.textVerified ? <AppText variant="caption" color="textSecondary">{t('bhakti.textUnverified')}</AppText> : null}
      </Section>
      {detail?.transliteration ? <Section title={t('bhakti.transliteration')}><AppText selectable>{detail.transliteration}</AppText></Section> : null}
      <Section title={t('bhakti.meaning')}>
        <AppText color={meaning ? undefined : 'textSecondary'}>{meaning ?? t('bhakti.noMeaning')}</AppText>
        {meaning && detail?.meaningUnreviewed ? <AppText variant="caption" color="textSecondary">{t('bhakti.meaningUnreviewed')}</AppText> : null}
      </Section>
      {comp.artworkPath && detail?.artworkCredit ? <AppText variant="caption" color="textSecondary">{detail.artworkCredit}</AppText> : null}
      {detail?.traditionalSource ? <Section title={t('bhakti.source')}><AppText variant="small" color="textSecondary">{detail.traditionalSource}</AppText></Section> : null}
    </AppScreen>
    <MiniPlayer />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  fill: { flex: 1 },
  disc: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.xs },
  section: { gap: spacing.sm },
  gap: { gap: spacing.sm },
  variant: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  prayer: { lineHeight: 30, fontSize: 18 },
});
