import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { StatusPill } from '@/components/StatusPill';
import { EmptyState } from '@/components/States';
import { RoundBack } from '@/features/presence/town-ui';
import { useTheme } from '@/theme/ThemeProvider';
import { cachedLookups, fetchComposition, fetchDetail, fetchLookups } from './bhakti-api';
import { MiniPlayer, MINI_PLAYER_SPACE } from './BhaktiPlayerUI';
import { localized, type Composition, type CompositionDetail } from './bhakti-logic';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="small" weight="semibold" color="textSecondary" accessibilityRole="header">{title.toUpperCase()}</AppText>
      {children}
    </View>
  );
}

export function BhaktiDetailScreen() {
  const { t } = useTranslation();
  const { language } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [comp, setComp] = useState<Composition | null | undefined>(undefined);
  const [lookups, setLookups] = useState(cachedLookups());
  const [detail, setDetail] = useState<CompositionDetail | null>(null);
  useEffect(() => {
    let live = true;
    void fetchComposition(String(id)).then((r) => live && setComp(r.ok ? r.data : null));
    void fetchDetail(String(id)).then((r) => live && r.ok && setDetail(r.data));
    if (!cachedLookups()) void fetchLookups().then((r) => live && r.ok && setLookups(r.data));
    return () => {
      live = false;
    };
  }, [id]);

  const catLabel = useMemo(() => localized(lookups?.categories.find((o) => o.id === comp?.category)?.label, language), [lookups, comp, language]);
  const deityLabel = useMemo(() => localized(lookups?.deities.find((o) => o.id === comp?.deity)?.label, language), [lookups, comp, language]);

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
