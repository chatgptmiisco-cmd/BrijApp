import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Play, Share2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Image, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState } from '@/components/States';
import { RoundBack } from '@/features/presence/town-ui';
import { useTheme } from '@/theme/ThemeProvider';
import { artworkUrl, fetchComposition, fetchDetail, fetchLookups, fetchTracksPage, type Lookups } from './bhakti-api';
import { MiniPlayer, MINI_PLAYER_SPACE, trackFrom, useVariantLabel } from './BhaktiPlayerUI';
import { localized, type Composition, type CompositionDetail } from './bhakti-logic';
import { useBhaktiPlayer, type Track } from './bhakti-player';

type Tab = 'read' | 'meaning';
const SIZES = [18, 22, 26] as const;
const TOOLBAR = 76;
const playerRoute = { pathname: '/bhakti/player' } as unknown as Href;

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.separator }]}>
      <AppText variant="caption" weight="semibold" color="textSecondary" accessibilityRole="header">{title.toUpperCase()}</AppText>
      {children}
    </View>
  );
}

/**
 * One prayer. Two tabs: Read (the prayer on a paper card) and Meaning (transliteration, meaning in the language you pick, about).
 * The bar at the bottom changes the text size, shares the prayer and plays its recording (Listen).
 */
export function BhaktiDetailScreen() {
  const { t } = useTranslation();
  const { language, colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const variantLabel = useVariantLabel();
  const player = useBhaktiPlayer();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [comp, setComp] = useState<Composition | null | undefined>(undefined);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [detail, setDetail] = useState<CompositionDetail | null>(null);
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [tab, setTab] = useState<Tab>('read');
  const [size, setSize] = useState(1);
  const [meaningLang, setMeaningLang] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void fetchComposition(String(id)).then((r) => live && setComp(r.ok ? r.data : null));
    void fetchDetail(String(id)).then((r) => live && r.ok && setDetail(r.data));
    void fetchLookups().then((r) => live && r.ok && setLookups(r.data));
    return () => {
      live = false;
    };
  }, [id]);
  // The recordings of this prayer (human ones first), so Listen knows whether there is anything to play.
  useEffect(() => {
    if (!lookups) return;
    let live = true;
    void fetchTracksPage({ query: '', composition: String(id) }, 0).then((r) => {
      if (!live) return;
      const list = r.ok ? r.data.items.map((row) => trackFrom(row, language, lookups.deities, variantLabel)) : [];
      setTracks([...list.filter((x) => x.real), ...list.filter((x) => !x.real)]);
    });
    return () => {
      live = false;
    };
    // variantLabel is rebuilt every render; the language and lookups already decide its output.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, lookups, language]);

  const meanings = useMemo(() => Object.entries(detail?.meaning ?? {}).filter(([k, v]) => !k.startsWith('_') && typeof v === 'string' && v).map(([k, v]) => ({ lang: k, text: v })), [detail]);
  const shownLang = meaningLang ?? meanings.find((m) => m.lang === language)?.lang ?? meanings.find((m) => m.lang === 'en')?.lang ?? meanings[0]?.lang ?? null;
  const meaning = meanings.find((m) => m.lang === shownLang)?.text ?? null;

  if (comp === null) {
    return (
      <AppScreen><View style={styles.head}><RoundBack /></View><EmptyState title={t('bhakti.notFound')} body="" /></AppScreen>
    );
  }
  if (!comp) return <AppScreen><View style={styles.head}><RoundBack /></View></AppScreen>;

  const title = localized(comp.title, language) ?? comp.id;
  const other = language === 'hi' ? comp.title.en : comp.title.hi;
  const art = artworkUrl(comp.artworkPath);
  const text = detail?.textOriginal ?? null;
  const stanzas = (text ?? '').split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);
  const description = localized(detail?.description, language);
  const listen = () => {
    if (!tracks?.length) return;
    player.playQueue(tracks, 0);
    router.push(playerRoute);
  };
  const share = () => void Share.share({ message: text ? `${title}\n\n${text}` : title }).catch(() => undefined);
  const lift = TOOLBAR + spacing.md;
  const fontSize = SIZES[size] ?? 22;

  return (
    <View style={styles.fill}>
      <AppScreen gap={spacing.md} contentStyle={{ paddingBottom: TOOLBAR + MINI_PLAYER_SPACE + spacing.xl }}>
        <View style={styles.head}>
          <RoundBack />
          {art ? <Image source={{ uri: art }} style={[styles.avatar, { borderColor: colors.accent }]} accessibilityIgnoresInvertColors /> : null}
          <View style={styles.grow}>
            <AppText variant="title" display numberOfLines={2} accessibilityRole="header">{title}</AppText>
            {other && other !== title ? <AppText serif style={{ color: colors.primary }}>{other}</AppText> : null}
          </View>
        </View>
        <View style={[styles.tabs, { backgroundColor: colors.primarySoft }]}>
          {(['read', 'meaning'] as const).map((x) => (
            <PressableScale key={x} onPress={() => setTab(x)} accessibilityRole="button" accessibilityState={{ selected: tab === x }} style={[styles.tab, tab === x && { backgroundColor: colors.primary }]}>
              <AppText weight="semibold" style={{ color: tab === x ? colors.onPrimary : colors.primary }}>{t(x === 'read' ? 'bhakti.tabRead' : 'bhakti.meaning')}</AppText>
            </PressableScale>
          ))}
        </View>

        {tab === 'read' ? (
          <View style={[styles.paper, { backgroundColor: colors.card, borderColor: colors.accent }]}>
            <View style={[styles.paperInner, { borderColor: colors.separator }]}>
              {stanzas.length > 0 ? (
                stanzas.map((st, i) => (
                  <View key={`${i}-${st.slice(0, 12)}`} style={styles.stanza}>
                    {i > 0 ? <View style={[styles.orn, { backgroundColor: colors.accent }]} /> : null}
                    <AppText serif selectable style={[styles.center, { fontSize, lineHeight: fontSize * 1.75 }]}>{st}</AppText>
                  </View>
                ))
              ) : (
                <AppText color="textSecondary" style={styles.center}>{detail?.entryKind === 'generic_collection' ? t('bhakti.noTextGeneric') : detail?.entryKind === 'instrumental_or_silent' ? t('bhakti.noTextSilent') : detail ? t('bhakti.noText') : ''}</AppText>
              )}
              {text && detail?.entryKind === 'naam_unit' ? <AppText variant="caption" color="textSecondary" style={styles.center}>{t('bhakti.naamUnit')}</AppText> : null}
              {text && !detail?.textVerified ? <AppText variant="caption" color="textSecondary" style={styles.center}>{t('bhakti.textUnverified')}</AppText> : null}
              {detail?.traditionalSource ? <AppText variant="caption" weight="semibold" color="textSecondary" style={styles.center}>{detail.traditionalSource.toUpperCase()}</AppText> : null}
            </View>
          </View>
        ) : (
          <View style={styles.gap}>
            {detail?.transliteration ? <Card title={t('bhakti.transliteration')}><AppText selectable style={{ fontStyle: 'italic', lineHeight: 26 }}>{detail.transliteration}</AppText></Card> : null}
            <Card title={t('bhakti.meaning')}>
              {meanings.length > 1 ? (
                <View style={styles.pills}>
                  {meanings.map((m) => (
                    <PressableScale key={m.lang} onPress={() => setMeaningLang(m.lang)} accessibilityRole="button" accessibilityState={{ selected: m.lang === shownLang }} style={[styles.pill, { backgroundColor: m.lang === shownLang ? colors.primary : colors.primarySoft }]}>
                      <AppText variant="small" weight="semibold" style={{ color: m.lang === shownLang ? colors.onPrimary : colors.primary }}>{langName[m.lang] ?? m.lang}</AppText>
                    </PressableScale>
                  ))}
                </View>
              ) : null}
              <AppText color={meaning ? undefined : 'textSecondary'}>{meaning ?? t('bhakti.noMeaning')}</AppText>
              {meaning && detail?.meaningUnreviewed ? <AppText variant="caption" color="textSecondary">{t('bhakti.meaningUnreviewed')}</AppText> : null}
            </Card>
            {description ? <Card title={t('bhakti.about')}><AppText>{description}</AppText></Card> : null}
            {comp.artworkPath && detail?.artworkCredit ? <AppText variant="caption" color="textSecondary">{detail.artworkCredit}</AppText> : null}
          </View>
        )}
      </AppScreen>

      <MiniPlayer lift={lift} />
      <View style={[styles.toolbar, { backgroundColor: colors.card, borderColor: colors.separator, bottom: insets.bottom + spacing.md }]}>
        <PressableScale onPress={() => setSize((n) => (n + 1) % SIZES.length)} accessibilityRole="button" accessibilityLabel={t('bhakti.textSize')} style={styles.tool}>
          <AppText serif weight="bold" style={{ color: colors.primary, fontSize: 18 }}>Aa</AppText>
        </PressableScale>
        <PressableScale onPress={share} accessibilityRole="button" accessibilityLabel={t('bhakti.share')} style={styles.tool}>
          <Share2 size={22} color={colors.primary} />
        </PressableScale>
        <PressableScale
          onPress={listen}
          disabled={!tracks?.length}
          accessibilityRole="button"
          accessibilityState={{ disabled: !tracks?.length }}
          accessibilityLabel={tracks && tracks.length === 0 ? t('bhakti.noRecordingForPrayer') : t('bhakti.listen')}
          style={[styles.listen, { backgroundColor: tracks?.length ? colors.primary : colors.primarySoft }]}
        >
          <Play size={16} color={tracks?.length ? colors.onPrimary : colors.textSecondary} fill={tracks?.length ? colors.onPrimary : colors.textSecondary} />
          <AppText weight="semibold" style={{ color: tracks?.length ? colors.onPrimary : colors.textSecondary }}>{tracks && tracks.length === 0 ? t('bhakti.noAudio') : t('bhakti.listen')}</AppText>
        </PressableScale>
      </View>
    </View>
  );
}

/** Each language's own name, for the pills above the meaning (these are names of languages, not translations of the app). */
const langName: Record<string, string> = { hi: 'हिन्दी', en: 'English', gu: 'ગુજરાતી', hinglish: 'Hinglish' };

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  avatar: { width: 52, height: 52, borderRadius: radius.pill, borderWidth: 1.5 },
  tabs: { flexDirection: 'row', borderRadius: radius.pill, padding: 4 },
  tab: { flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  paper: { borderRadius: radius.xl, borderWidth: 1.5, padding: 6 },
  paperInner: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, gap: spacing.md, alignItems: 'stretch' },
  stanza: { gap: spacing.md, alignItems: 'stretch' },
  orn: { alignSelf: 'center', width: 56, height: 2, borderRadius: 1 },
  gap: { gap: spacing.md },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.sm },
  pills: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  pill: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill, justifyContent: 'center' },
  toolbar: { position: 'absolute', left: spacing.xl, right: spacing.xl, height: TOOLBAR - spacing.md, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: spacing.sm },
  tool: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  listen: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill },
});
