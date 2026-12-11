import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { EmptyState } from '@/components/States';
import { BhajanPlayer } from '@/features/bhajan/bhajan-ui';
import { RoundBack } from '@/features/presence/town-ui';
import { useTheme } from '@/theme/ThemeProvider';
import { audioUrl, cachedCatalogue, fetchCatalogue, fetchDetail } from './bhakti-api';
import { audioKind, formatDuration, localized, type AudioVariant, type Composition, type CompositionDetail } from './bhakti-logic';

function useVariantLabel() {
  const { t } = useTranslation();
  return (a: AudioVariant) => {
    const kind = { voice: t('bhakti.voiceOnly'), music: t('bhakti.withMusic'), single: t('bhakti.single'), continuous: t('bhakti.continuous'), original: t('bhakti.original') }[audioKind(a.variant)];
    const voice = { male: t('bhakti.male'), female: t('bhakti.female'), human: t('bhakti.human'), mixed: t('bhakti.mixed') }[a.voiceType];
    return a.voiceType === 'human' && audioKind(a.variant) === 'original' ? kind : `${voice} · ${kind}`;
  };
}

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
  const { colors } = useTheme();
  const label = useVariantLabel();
  const [sel, setSel] = useState<AudioVariant | undefined>(comp.audio[0]);
  const [res, setRes] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    let live = true;
    if (sel) void audioUrl(sel).then((u) => live && setRes({ id: sel.id, url: u }));
    return () => {
      live = false;
    };
  }, [sel]);
  const url: string | null | 'loading' = sel && res?.id === sel.id ? res.url : 'loading';

  if (comp.audio.length === 0) return <AppText color="textSecondary">{t('bhakti.noAudio')}</AppText>;
  return (
    <View style={styles.gap}>
      {comp.audio.map((a) => {
        const on = sel?.id === a.id;
        return (
          <PressableScale key={a.id} onPress={() => setSel(a)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[styles.variant, { backgroundColor: on ? colors.primarySoft : colors.card, borderColor: on ? colors.primary : colors.separator }]}>
            <View style={styles.grow}>
              <AppText weight="semibold">{label(a)}</AppText>
              <AppText variant="caption" color="textSecondary">{formatDuration(a.durationMs)}</AppText>
            </View>
            {a.status !== 'published' ? <StatusPill label={t('bhakti.draft')} tone="warning" /> : null}
          </PressableScale>
        );
      })}
      {sel && url === 'loading' ? <AppText variant="small" color="textSecondary">{t('bhakti.audioLoading')}</AppText> : null}
      {sel && url === null ? <AppText variant="small" color="error">{t('bhakti.audioLoadFailed')}</AppText> : null}
      {sel && typeof url === 'string' ? <BhajanPlayer key={sel.id} uri={url} label={label(sel)} /> : null}
      {sel?.sourceKind === 'ai_generated' ? <AppText variant="caption" color="textSecondary">{t('bhakti.synthetic')}</AppText> : null}
      {sel?.attribution ? <AppText variant="caption" color="textSecondary">{sel.attribution}</AppText> : null}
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
    <AppScreen gap={spacing.lg}>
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
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  meta: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.xs },
  section: { gap: spacing.sm },
  gap: { gap: spacing.sm },
  variant: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  prayer: { lineHeight: 30, fontSize: 18 },
});
