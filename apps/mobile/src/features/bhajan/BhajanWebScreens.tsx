import { useRouter, type Href } from 'expo-router';
import { Library, Mic, Upload } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { useToast } from '@/components/Toast';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { WebButton } from '@/web/ui/WebButton';
import { WebChoice } from '@/web/ui/WebChoice';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebPage } from '@/web/ui/WebPage';
import { WebPageHead } from '@/web/ui/WebPageHead';
import { fontFamilyFor } from '@/theme/fonts';
import { formatDuration } from './bhajan-format';
import { pickAndAddRecording } from './bhajan-upload';
import { BhajanRow, useBhajans } from './bhajan-ui';
import { type Bhajan } from './bhajan-repository';

/**
 * Web presentation of Mera Bhajan. The route is only reachable in development and staging builds (the layout redirects production
 * visitors to Home), and the recording and generation screens keep their phone implementation: they need the microphone and the
 * on-device engine. These screens only arrange the same library data (`useBhajans`) and the same upload action for a desktop page.
 */

const open = (id: string) => ({ pathname: '/bhajan/[id]', params: { id } }) as unknown as Href;

function useSub() {
  const { t, i18n } = useTranslation();
  return (b: Bhajan) =>
    `${new Date(b.createdAt).toLocaleDateString(i18n.language === 'gu' ? 'gu-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} Â· ${formatDuration(b.durationMs)} Â· ${t(b.source === 'recorded' ? 'bhajan.srcRecorded' : 'bhajan.srcUploaded')}`;
}

/** Readable centred column for the screens that keep their phone layout (record, detail). */
export function BhajanWebFrame({ children, maxWidth = 780 }: { children: ReactNode; maxWidth?: number }) {
  return <View style={{ flex: 1, width: '100%', maxWidth, alignSelf: 'center' }}>{children}</View>;
}

export function BhajanHomeWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { items, ownerId } = useBhajans();
  const sub = useSub();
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
    <WebPage maxWidth={1120}>
      <WebPageHead kicker={t('web.bhajan.kicker')} title={t('bhajan.title')} lead={t('bhajan.tagline')} />
      <View style={styles.cols}>
        <Panel style={styles.actions}>
          <AppText variant="subtitle" weight="semibold">{t('web.bhajan.start')}</AppText>
          <WebButton icon={Mic} label={t('bhajan.recordNew')} onPress={() => router.push('/bhajan/record' as Href)} />
          <WebButton kind="quiet" icon={Upload} label={t('bhajan.uploadOld')} disabled={busy || !ownerId} onPress={() => void upload()} />
          <WebButton kind="quiet" icon={Library} label={t('bhajan.myBhajans')} onPress={() => router.push('/bhajan/library' as Href)} />
          <View style={styles.steps}>
            <AppText variant="caption" weight="bold" color="textSecondary">{t('bhajan.howItWorks').toUpperCase()}</AppText>
            {(['step1', 'step2', 'step3'] as const).map((k, i) => (
              <AppText key={k} variant="small" color="textSecondary">{`${i + 1}. ${t(`bhajan.${k}`)}`}</AppText>
            ))}
          </View>
        </Panel>
        <View style={styles.recent}>
          <AppText variant="subtitle" weight="semibold">{t('bhajan.recent')}</AppText>
          {items === null ? null : items.length === 0 ? (
            <WebEmpty icon={Mic} title={t('bhajan.emptyTitle')} body={t('bhajan.emptyBody')} />
          ) : (
            <View style={styles.list}>
              {items.slice(0, 6).map((b) => (
                <BhajanRow key={b.id} bhajan={b} sub={sub(b)} onPress={() => router.push(open(b.id))} />
              ))}
            </View>
          )}
        </View>
      </View>
    </WebPage>
  );
}

type Filter = 'all' | 'fav' | 'recorded' | 'uploaded';

export function BhajanLibraryWebScreen() {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const router = useRouter();
  const { items } = useBhajans();
  const sub = useSub();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const needle = q.trim().toLowerCase();
  const shown = (items ?? []).filter((b) => (filter === 'all' || (filter === 'fav' ? b.favourite : b.source === filter)) && (!needle || b.title.toLowerCase().includes(needle)));

  return (
    <WebPage maxWidth={1120}>
      <WebPageHead kicker={t('bhajan.title')} title={t('bhajan.myBhajans')} actions={<WebButton icon={Mic} label={t('bhajan.recordNew')} onPress={() => router.push('/bhajan/record' as Href)} />} />
      <Panel padding={20} style={styles.filters}>
        <View style={[styles.search, { backgroundColor: colors.background, borderColor: colors.separator }]}>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('bhajan.searchPh')}
            placeholderTextColor={colors.textSecondary}
            accessibilityLabel={t('bhajan.searchPh')}
            style={[styles.input, { color: colors.text, fontFamily: fontFamilyFor(language, 'regular') }, { outlineStyle: 'none' } as never]}
          />
        </View>
        <WebChoice
          label={t('bhajan.myBhajans')}
          value={filter}
          onChange={setFilter}
          items={[
            { key: 'all', label: t('bhajan.fAll') },
            { key: 'fav', label: t('bhajan.fFav') },
            { key: 'recorded', label: t('bhajan.fRecorded') },
            { key: 'uploaded', label: t('bhajan.fUploaded') },
          ]}
        />
      </Panel>
      {items !== null && shown.length === 0 ? (
        <WebEmpty icon={Mic} title={items.length === 0 ? t('bhajan.emptyTitle') : t('bhajan.noMatch')} body={items.length === 0 ? t('bhajan.emptyBody') : undefined} />
      ) : (
        <View style={styles.grid}>
          {shown.map((b) => (
            <View key={b.id} style={styles.cell}>
              <BhajanRow bhajan={b} sub={sub(b)} onPress={() => router.push(open(b.id))} />
            </View>
          ))}
        </View>
      )}
    </WebPage>
  );
}

const styles = StyleSheet.create({
  cols: { flexDirection: 'row', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' },
  actions: { flexBasis: 340, flexGrow: 1, maxWidth: '100%', gap: 12 },
  steps: { gap: 4, marginTop: 8 },
  recent: { flexBasis: 480, flexGrow: 2, minWidth: 0, maxWidth: '100%', gap: 14 },
  list: { gap: 12 },
  filters: { gap: 14 },
  search: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 52, justifyContent: 'center' },
  input: { fontSize: 16, paddingVertical: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  cell: { flexBasis: 340, flexGrow: 1, minWidth: 0, maxWidth: '100%' },
});

