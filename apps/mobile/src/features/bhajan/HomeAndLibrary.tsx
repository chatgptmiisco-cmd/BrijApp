import { useRouter, type Href } from 'expo-router';
import { Library, Mic, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PageHeader } from '@/components/PageHeader';
import { GhostButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { FormInput } from '@/components/FormInput';
import { SectionHeader } from '@/components/SectionHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState } from '@/components/States';
import { useToast } from '@/components/Toast';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDuration } from './bhajan-format';
import { pickAndAddRecording } from './bhajan-upload';
import { BhajanRow, useBhajans } from './bhajan-ui';
import { type Bhajan } from './bhajan-repository';

const open = (id: string) => ({ pathname: '/bhajan/[id]', params: { id } }) as unknown as Href;

function useSub() {
  const { t, i18n } = useTranslation();
  return (b: Bhajan) =>
    `${new Date(b.createdAt).toLocaleDateString(i18n.language === 'gu' ? 'gu-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · ${formatDuration(b.durationMs)} · ${t(b.source === 'recorded' ? 'bhajan.srcRecorded' : 'bhajan.srcUploaded')}`;
}

export function BhajanHomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { items, ownerId } = useBhajans();
  const sub = useSub();
  const [how, setHow] = useState(false);
  const [busy, setBusy] = useState(false);

  const upload = async () => {
    if (!ownerId) return;
    setBusy(true);
    const r = await pickAndAddRecording(ownerId, (n) => t('bhajan.defaultName', { n }));
    setBusy(false);
    if (r.ok) router.push(open(r.id));
    else if (r.reason === 'TOO_BIG') toast.show(t('bhajan.uploadTooBig'), 'error');
    else if (r.reason === 'UNAVAILABLE') toast.show(t('bhajan.needsUpdate'), 'error');
    else if (r.reason !== 'CANCELLED') toast.show(t('bhajan.uploadFailed'), 'error');
  };

  return (
    <AppScreen gap={spacing.lg}>
      <PageHeader title={t('bhajan.title')} path={t('nav.home')} trailing={<GuideHelpButton tourId="bhajan" />} />
      <GuideOffer tourId="bhajan" />

      <SpiritualCard tone="tinted">
        <AppText variant="bodyLarge" display color="heading">{t('bhajan.tagline')}</AppText>
        <TourTarget id="bhajan.record">
          <PrimaryButton
            label={t('bhajan.recordNew')}
            icon={<Mic size={22} color={colors.onPrimary} />}
            onPress={() => router.push('/bhajan/record' as Href)}
          />
        </TourTarget>
        <TourTarget id="bhajan.upload">
          <SecondaryButton
            label={t('bhajan.uploadOld')}
            icon={<Upload size={20} color={colors.primary} />}
            loading={busy}
            onPress={() => void upload()}
          />
        </TourTarget>
        <View style={styles.pair}>
          <View style={styles.grow}>
            <TourTarget id="bhajan.library">
              <GhostButton
                label={t('bhajan.myBhajans')}
                icon={<Library size={18} color={colors.primary} />}
                onPress={() => router.push('/bhajan/library' as Href)}
              />
            </TourTarget>
          </View>
          <View style={styles.grow}>
            <GhostButton label={t('bhajan.howItWorks')} onPress={() => setHow((v) => !v)} />
          </View>
        </View>
      </SpiritualCard>

      {how ? (
        <SpiritualCard>
          {(['step1', 'step2', 'step3'] as const).map((k, i) => (
            <AppText key={k}>{`${i + 1}. ${t(`bhajan.${k}`)}`}</AppText>
          ))}
        </SpiritualCard>
      ) : null}

      <SectionHeader title={t('bhajan.recent')} />
      {items === null ? null : items.length === 0 ? (
        <EmptyState icon={Mic} title={t('bhajan.emptyTitle')} body={t('bhajan.emptyBody')} />
      ) : (
        <View style={styles.list}>
          {items.slice(0, 3).map((b) => (
            <BhajanRow key={b.id} bhajan={b} sub={sub(b)} onPress={() => router.push(open(b.id))} />
          ))}
        </View>
      )}
    </AppScreen>
  );
}

type Filter = 'all' | 'fav' | 'recorded' | 'uploaded';

export function BhajanLibraryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { items } = useBhajans();
  const sub = useSub();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const needle = q.trim().toLowerCase();
  const shown = (items ?? []).filter(
    (b) =>
      (filter === 'all' || (filter === 'fav' ? b.favourite : b.source === filter)) &&
      (!needle || b.title.toLowerCase().includes(needle)),
  );

  return (
    <AppScreen gap={spacing.md}>
      <PageHeader title={t('bhajan.myBhajans')} path={t('bhajan.title')} />
      <TourTarget id="bhajan.search">
        <FormInput label={t('bhajan.searchPh')} value={q} onChangeText={setQ} placeholder={t('bhajan.searchPh')} />
      </TourTarget>
      <SegmentedControl
        accessibilityLabel={t('bhajan.myBhajans')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: t('bhajan.fAll') },
          { value: 'fav', label: t('bhajan.fFav') },
          { value: 'recorded', label: t('bhajan.fRecorded') },
          { value: 'uploaded', label: t('bhajan.fUploaded') },
        ]}
      />
      {items !== null && shown.length === 0 ? (
        <EmptyState icon={Mic} title={items.length === 0 ? t('bhajan.emptyTitle') : t('bhajan.noMatch')} body={items.length === 0 ? t('bhajan.emptyBody') : ''} />
      ) : (
        <View style={styles.list}>
          {shown.map((b) => (
            <BhajanRow key={b.id} bhajan={b} sub={sub(b)} onPress={() => router.push(open(b.id))} />
          ))}
        </View>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  pair: { flexDirection: 'row', gap: spacing.sm },
  list: { gap: spacing.sm },
});
