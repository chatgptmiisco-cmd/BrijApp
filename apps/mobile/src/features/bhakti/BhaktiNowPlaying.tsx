import { useRouter, type Href } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BookOpen, ChevronDown, Moon, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, Image, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { fetchDetail, PAGE_SIZE } from './bhakti-api';
import { formatDuration, type CompositionDetail } from './bhakti-logic';
import { useBhaktiPlayer } from './bhakti-player';

/** The Now Playing screen is always dark and warm (a fixed palette, like a music player), whatever theme the rest of the app uses. */
const NP = { bg: '#241B17', cream: '#F4E9DC', soft: '#CDBFB4', gold: '#BA9655', goldText: '#E7C98A', ink: '#302520', glass: 'rgba(255,255,255,0.14)', row: 'rgba(255,255,255,0.08)' } as const;

type Tab = 'art' | 'words' | 'queue';

/** The prayer's lines, each with its transliteration underneath when both have the same number of lines. */
function WordsPanel({ compositionId }: { compositionId: string }) {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState<{ id: string; detail: CompositionDetail | null } | null>(null);
  useEffect(() => {
    let live = true;
    void fetchDetail(compositionId).then((r) => live && setLoaded({ id: compositionId, detail: r.ok ? r.data : null }));
    return () => {
      live = false;
    };
  }, [compositionId]);
  const detail = loaded?.id === compositionId ? loaded.detail : null;
  const lines = (detail?.textOriginal ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const translit = (detail?.transliteration ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const paired = translit.length === lines.length;
  if (loaded?.id === compositionId && lines.length === 0) {
    return <AppText style={[styles.center, { color: NP.soft }]}>{t('bhakti.noText')}</AppText>;
  }
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.words}>
      {lines.map((line, i) => (
        <View key={`${i}-${line}`} style={styles.wordLine}>
          <AppText serif selectable style={[styles.center, styles.wordText]}>{line}</AppText>
          {paired ? <AppText variant="small" style={[styles.center, { color: NP.soft, fontStyle: 'italic' }]}>{translit[i]}</AppText> : null}
        </View>
      ))}
    </ScrollView>
  );
}

/** Up next: the queue, ten rows at a time, with shuffle, clear and a remove button on each row. */
function QueuePanel({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const s = useBhaktiPlayer();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const visible = s.queue.slice(0, Math.max(limit, s.index + 1));
  return (
    <FlatList
      data={visible}
      keyExtractor={(q) => q.id}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View style={styles.queueHead}>
          <AppText serif weight="bold" style={[styles.queueTitle, { color: NP.cream }]}>
            {t('bhakti.upNext')} <AppText variant="small" style={{ color: NP.soft }}>· {t('bhakti.queueCount', { n: s.queue.length })}</AppText>
          </AppText>
          <View style={styles.pills}>
            <PressableScale onPress={s.toggleShuffle} accessibilityRole="button" accessibilityState={{ selected: s.shuffle }} style={[styles.pill, { backgroundColor: s.shuffle ? NP.gold : NP.glass }]}>
              <AppText variant="small" weight="semibold" style={{ color: s.shuffle ? NP.ink : NP.cream }}>{t('bhakti.shuffle')}</AppText>
            </PressableScale>
            <PressableScale
              onPress={() => {
                s.close();
                onClose();
              }}
              accessibilityRole="button"
              style={[styles.pill, { backgroundColor: NP.glass }]}
            >
              <AppText variant="small" weight="semibold" style={{ color: NP.cream }}>{t('bhakti.clear')}</AppText>
            </PressableScale>
          </View>
        </View>
      }
      renderItem={({ item: q, index: i }) => {
        const on = i === s.index;
        return (
          <PressableScale onPress={() => s.playQueue(s.queue, i)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.qRow, { backgroundColor: on ? 'rgba(186,150,85,0.22)' : NP.row }]}>
            {q.artworkUri ? <Image source={{ uri: q.artworkUri }} style={styles.qArt} accessibilityIgnoresInvertColors /> : <View style={[styles.qArt, { backgroundColor: NP.glass }]} />}
            <View style={styles.grow}>
              <AppText serif weight="semibold" numberOfLines={1} style={{ color: on ? NP.goldText : NP.cream }}>{q.title}</AppText>
              <AppText variant="caption" numberOfLines={1} style={{ color: NP.soft }}>{q.subtitle}</AppText>
            </View>
            <AppText variant="caption" style={{ color: NP.soft }}>{formatDuration(q.variant.durationMs)}</AppText>
            <PressableScale onPress={() => s.removeAt(i)} accessibilityRole="button" accessibilityLabel={`${t('bhakti.remove')}: ${q.title}`} style={styles.qRemove}>
              <X size={16} color={NP.soft} />
            </PressableScale>
          </PressableScale>
        );
      }}
      ItemSeparatorComponent={Gap}
      onEndReached={() => visible.length < s.queue.length && setLimit((n) => n + PAGE_SIZE)}
      onEndReachedThreshold={0.5}
    />
  );
}

/**
 * The full "now playing" screen. One page with three tabs: Artwork (the deity picture fills the screen), Words (the prayer text) and
 * Up next (the queue). The title, progress, controls and the chant / sleep / read chips stay in place on all three.
 */
export function NowPlayingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const s = useBhaktiPlayer();
  const [tab, setTab] = useState<Tab>('art');
  const [width, setWidth] = useState(0);
  const track = s.queue[s.index];
  const RepeatIcon = s.repeat === 'one' ? Repeat1 : Repeat;
  const art = tab === 'art';
  const fraction = s.duration > 0 ? Math.min(1, s.position / s.duration) : 0;

  // When the queue is emptied (Clear, or the last track removed) there is nothing left to show.
  useEffect(() => {
    if (!track) router.back();
  }, [track, router]);

  const chantLabel = s.chantTarget > 0
    ? `${t('bhakti.chantOn', { n: s.chantTarget })}${s.playing || s.chantDone > 0 ? ` · ${t('bhakti.chantProgress', { done: s.chantDone + 1, n: s.chantTarget })}` : ''}`
    : t('bhakti.chantOff');
  const sleepLabel = s.sleepMinutes > 0 ? t('bhakti.sleepOn', { n: s.sleepMinutes }) : t('bhakti.sleepOff');
  const tabs: { id: Tab; label: string }[] = [{ id: 'art', label: t('bhakti.tabArtwork') }, { id: 'words', label: t('bhakti.tabWords') }, { id: 'queue', label: t('bhakti.tabUpNext') }];
  const openPrayer = () => track && router.push({ pathname: '/bhakti/[id]', params: { id: track.compositionId } } as unknown as Href);

  return (
    <View style={[styles.fill, { backgroundColor: NP.bg }]}>
      {track?.artworkUri ? (
        <Image source={{ uri: track.artworkUri }} blurRadius={art ? 0 : 24} resizeMode="cover" style={[styles.backdrop, { height: height * 0.72 }]} accessibilityIgnoresInvertColors />
      ) : null}
      <LinearGradient colors={['rgba(36,27,23,0.6)', 'rgba(36,27,23,0)', 'rgba(36,27,23,0.8)', NP.bg]} locations={[0, 0.28, 0.8, 1]} style={[styles.backdrop, { height: height * 0.72 }]} pointerEvents="none" />
      {!art ? <View style={[StyleSheet.absoluteFill, { backgroundColor: NP.bg, opacity: 0.72 }]} pointerEvents="none" /> : null}
      <View style={[styles.fill, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.lg, paddingHorizontal: screenPadding }]}>
        <View style={styles.top}>
          <PressableScale onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('common.back')} style={styles.ctl}>
            <ChevronDown size={28} color="#FFFFFF" />
          </PressableScale>
          <AppText variant="small" weight="semibold" style={{ color: '#E8DCCD', letterSpacing: 1.4 }}>{t('bhakti.nowPlaying').toUpperCase()}</AppText>
          <View style={styles.ctl} />
        </View>
        <View style={[styles.tabs, { backgroundColor: NP.glass }]}>
          {tabs.map((x) => (
            <PressableScale key={x.id} onPress={() => setTab(x.id)} accessibilityRole="button" accessibilityState={{ selected: tab === x.id }} style={[styles.tab, tab === x.id && { backgroundColor: NP.gold }]}>
              <AppText weight="semibold" style={{ color: tab === x.id ? NP.ink : NP.cream }}>{x.label}</AppText>
            </PressableScale>
          ))}
        </View>
        <View style={styles.middle}>
          {track && tab === 'words' ? <WordsPanel compositionId={track.compositionId} /> : null}
          {track && tab === 'queue' ? <QueuePanel onClose={() => router.back()} /> : null}
        </View>
        {track ? (
          <View style={styles.bottom}>
            <View style={styles.titles}>
              <View style={[styles.badge, { backgroundColor: NP.gold }]}>
                <AppText variant="caption" weight="bold" style={{ color: NP.ink }}>{track.real ? t('bhakti.realRecordings') : t('bhakti.computerVoices')}</AppText>
              </View>
              <AppText variant="title" display numberOfLines={2} style={{ color: '#FFFFFF' }}>{track.title}</AppText>
              <AppText numberOfLines={1} style={{ color: NP.soft }}>{s.failed ? t('bhakti.audioLoadFailed') : s.loading ? t('bhakti.audioLoading') : track.subtitle}</AppText>
            </View>
            <View>
              <PressableScale
                onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
                onPress={(e) => width > 0 && s.duration > 0 && s.seek((e.nativeEvent.locationX / width) * s.duration)}
                scaleTo={1}
                accessibilityRole="adjustable"
                accessibilityLabel={`${formatDuration(s.position * 1000)} / ${formatDuration(s.duration * 1000)}`}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(e) => s.seek(Math.min(s.duration, Math.max(0, s.position + (e.nativeEvent.actionName === 'increment' ? 10 : -10))))}
                style={styles.trackHit}
              >
                <View style={[styles.bar, { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
                  <View style={[styles.barFill, { width: `${fraction * 100}%`, backgroundColor: NP.gold }]} />
                </View>
              </PressableScale>
              <View style={styles.times}>
                <AppText variant="caption" style={{ color: NP.soft }}>{formatDuration(s.position * 1000)}</AppText>
                <AppText variant="caption" style={{ color: NP.soft }}>{formatDuration(s.duration * 1000)}</AppText>
              </View>
            </View>
            <View style={styles.controls}>
              <PressableScale onPress={s.toggleShuffle} accessibilityRole="button" accessibilityState={{ selected: s.shuffle }} accessibilityLabel={t('bhakti.shuffle')} style={styles.ctl}>
                <Shuffle size={22} color={s.shuffle ? NP.gold : NP.soft} />
              </PressableScale>
              <PressableScale onPress={s.previous} accessibilityRole="button" accessibilityLabel={t('bhakti.previous')} style={styles.ctl}>
                <SkipBack size={30} color="#FFFFFF" fill="#FFFFFF" />
              </PressableScale>
              <PressableScale onPress={s.toggle} feedback accessibilityRole="button" accessibilityLabel={s.playing ? t('bhajan.playing') : t('bhajan.play')} style={[styles.big, { backgroundColor: NP.gold }]}>
                {s.playing ? <Pause size={32} color={NP.ink} fill={NP.ink} /> : <Play size={32} color={NP.ink} fill={NP.ink} />}
              </PressableScale>
              <PressableScale onPress={s.next} accessibilityRole="button" accessibilityLabel={t('bhakti.next')} style={styles.ctl}>
                <SkipForward size={30} color="#FFFFFF" fill="#FFFFFF" />
              </PressableScale>
              <PressableScale onPress={s.cycleRepeat} accessibilityRole="button" accessibilityState={{ selected: s.repeat !== 'off' }} accessibilityLabel={t('bhakti.repeat')} style={styles.ctl}>
                <RepeatIcon size={22} color={s.repeat !== 'off' ? NP.gold : NP.soft} />
              </PressableScale>
            </View>
            <View style={styles.chips}>
              <PressableScale onPress={s.cycleChant} accessibilityRole="button" accessibilityState={{ selected: s.chantTarget > 0 }} style={[styles.chip, { backgroundColor: s.chantTarget > 0 ? NP.gold : NP.glass }]}>
                <AppText variant="small" weight="semibold" style={{ color: s.chantTarget > 0 ? NP.ink : NP.cream }}>{chantLabel}</AppText>
              </PressableScale>
              <PressableScale onPress={s.cycleSleep} accessibilityRole="button" accessibilityState={{ selected: s.sleepMinutes > 0 }} style={[styles.chip, { backgroundColor: s.sleepMinutes > 0 ? NP.gold : NP.glass }]}>
                <Moon size={14} color={s.sleepMinutes > 0 ? NP.ink : NP.cream} />
                <AppText variant="small" weight="semibold" style={{ color: s.sleepMinutes > 0 ? NP.ink : NP.cream }}>{sleepLabel}</AppText>
              </PressableScale>
              <PressableScale onPress={openPrayer} accessibilityRole="button" style={[styles.chip, { backgroundColor: NP.glass }]}>
                <BookOpen size={14} color={NP.cream} />
                <AppText variant="small" weight="semibold" style={{ color: NP.cream }}>{t('bhakti.readPrayer')}</AppText>
              </PressableScale>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const Gap = () => <View style={{ height: spacing.xs }} />;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1 },
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0 },
  center: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tabs: { flexDirection: 'row', borderRadius: radius.pill, padding: 3, marginTop: spacing.xs },
  tab: { flex: 1, minHeight: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1, marginTop: spacing.md },
  words: { flexGrow: 1, justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.md },
  wordLine: { gap: 2 },
  wordText: { color: NP.cream, fontSize: 22, lineHeight: 36 },
  queueHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: spacing.sm },
  queueTitle: { fontSize: 18 },
  pills: { flexDirection: 'row', gap: spacing.sm },
  pill: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  qRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md },
  qArt: { width: 44, height: 44, borderRadius: radius.sm },
  qRemove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  bottom: { gap: spacing.md },
  titles: { gap: spacing.xs, alignItems: 'flex-start' },
  badge: { paddingHorizontal: spacing.md, paddingVertical: 3, borderRadius: radius.pill },
  trackHit: { height: 28, justifyContent: 'center' },
  bar: { height: 5, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 5, borderRadius: 3 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ctl: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  big: { width: 76, height: 76, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill },
});
