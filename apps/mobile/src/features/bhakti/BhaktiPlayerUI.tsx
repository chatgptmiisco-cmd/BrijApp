import { useRouter, type Href } from 'expo-router';
import { ChevronDown, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, X } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Image, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { artworkUrl, PAGE_SIZE, type TrackRow } from './bhakti-api';
import { audioKind, formatDuration, localized, type AudioVariant, type LabelledOption } from './bhakti-logic';
import { useBhaktiPlayer, type Track } from './bhakti-player';

const playerRoute = { pathname: '/bhakti/player' } as unknown as Href;
/** Space a screen should leave at its bottom so the mini player never covers the last row. */
export const MINI_PLAYER_SPACE = 84;

/** A real (human) recording, as opposed to a computer-generated voice. */
export const isReal = (a: AudioVariant) => a.sourceKind !== 'ai_generated';

export function useVariantLabel() {
  const { t } = useTranslation();
  return (a: AudioVariant) => {
    const kind = { voice: t('bhakti.voiceOnly'), music: t('bhakti.withMusic'), single: t('bhakti.single'), continuous: t('bhakti.continuous'), original: t('bhakti.original') }[audioKind(a.variant)];
    const voice = { male: t('bhakti.male'), female: t('bhakti.female'), human: t('bhakti.human'), mixed: t('bhakti.mixed') }[a.voiceType];
    return a.voiceType === 'human' && audioKind(a.variant) === 'original' ? kind : `${voice} · ${kind}`;
  };
}

/** The player's track for one recording row (the row carries the few facts of its prayer that are needed). */
export function trackFrom(row: TrackRow, lang: string, deities: LabelledOption[] | undefined, variantLabel: (a: AudioVariant) => string): Track {
  const deity = localized(deities?.find((d) => d.id === row.comp.deity)?.label, lang) ?? '';
  return {
    id: row.audio.id,
    compositionId: row.comp.id,
    title: localized(row.comp.title, lang) ?? row.comp.id,
    subtitle: [deity, variantLabel(row.audio)].filter(Boolean).join(' · '),
    artworkUri: artworkUrl(row.comp.artworkPath),
    variant: row.audio,
    real: isReal(row.audio),
  };
}

function Art({ uri, size, letter }: { uri: string | null; size: number; letter: string }) {
  const { colors } = useTheme();
  const box = { width: size, height: size, borderRadius: size > 100 ? radius.xl : radius.md };
  return uri ? (
    <Image source={{ uri }} style={box} accessibilityIgnoresInvertColors />
  ) : (
    <View style={[box, styles.mono, { backgroundColor: colors.primarySoft }]}>
      <AppText variant="title" display style={{ color: colors.primary }}>{letter}</AppText>
    </View>
  );
}

/** Bar shown at the bottom of the Bhakti screens while something is queued; tap it to open the full player. */
export function MiniPlayer() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const s = useBhaktiPlayer();
  const track = s.queue[s.index];
  if (!track) return null;
  const fraction = s.duration > 0 ? Math.min(1, s.position / s.duration) : 0;
  return (
    <View style={[styles.mini, { backgroundColor: colors.card, borderColor: colors.separator, bottom: insets.bottom + spacing.sm }]}>
      <PressableScale onPress={() => router.push(playerRoute)} accessibilityRole="button" accessibilityLabel={`${t('bhakti.nowPlaying')}: ${track.title}`} style={styles.miniMain}>
        <Art uri={track.artworkUri} size={44} letter={track.title.trim().charAt(0)} />
        <View style={styles.grow}>
          <AppText weight="semibold" numberOfLines={1}>{track.title}</AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>{s.failed ? t('bhakti.audioLoadFailed') : s.loading ? t('bhakti.audioLoading') : track.subtitle}</AppText>
        </View>
      </PressableScale>
      <PressableScale onPress={s.toggle} feedback accessibilityRole="button" accessibilityLabel={s.playing ? t('bhajan.playing') : t('bhajan.play')} style={[styles.miniBtn, { backgroundColor: colors.primary }]}>
        {s.playing ? <Pause size={20} color={colors.onPrimary} fill={colors.onPrimary} /> : <Play size={20} color={colors.onPrimary} fill={colors.onPrimary} />}
      </PressableScale>
      <PressableScale onPress={s.next} accessibilityRole="button" accessibilityLabel={t('bhakti.next')} style={styles.miniBtn}>
        <SkipForward size={22} color={colors.text} />
      </PressableScale>
      <PressableScale onPress={s.close} accessibilityRole="button" accessibilityLabel={t('bhakti.stop')} style={styles.miniBtn}>
        <X size={20} color={colors.textSecondary} />
      </PressableScale>
      <View style={[styles.miniTrack, { backgroundColor: colors.separator }]}>
        <View style={[styles.miniFill, { width: `${fraction * 100}%`, backgroundColor: colors.primary }]} />
      </View>
    </View>
  );
}

/** The full "now playing" screen: large artwork, seek bar, previous / play / next, shuffle and repeat, and the queue. */
export function NowPlayingScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const s = useBhaktiPlayer();
  const [width, setWidth] = useState(0);
  const track = s.queue[s.index];
  const open = (id: string) => router.push({ pathname: '/bhakti/[id]', params: { id } } as unknown as Href);
  const RepeatIcon = s.repeat === 'one' ? Repeat1 : Repeat;
  // The queue shows 10 tracks at a time and reveals 10 more as the list is scrolled.
  const [limit, setLimit] = useState(PAGE_SIZE);
  const visible = s.queue.slice(0, Math.max(limit, s.index + 1));
  const header = (
    <View style={styles.headerWrap}>
      <View style={styles.top}>
        <PressableScale onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('common.back')} style={styles.miniBtn}>
          <ChevronDown size={28} color={colors.text} />
        </PressableScale>
        <AppText variant="small" weight="semibold" color="textSecondary">{t('bhakti.nowPlaying').toUpperCase()}</AppText>
        <View style={styles.miniBtn} />
      </View>
      {!track ? (
        <AppText color="textSecondary" style={styles.center}>{t('bhakti.queueEmpty')}</AppText>
      ) : (
        <>
          <View style={styles.artWrap}>
            <Art uri={track.artworkUri} size={280} letter={track.title.trim().charAt(0)} />
          </View>
          <View style={styles.titles}>
            <AppText variant="title" display numberOfLines={2} style={styles.center}>{track.title}</AppText>
            <AppText color="textSecondary" numberOfLines={1} style={styles.center}>{track.subtitle}</AppText>
            <AppText variant="caption" color="textSecondary" style={styles.center}>{track.real ? t('bhakti.realRecordings') : t('bhakti.computerVoices')}</AppText>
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
              <View style={[styles.track, { backgroundColor: colors.separator }]}>
                <View style={[styles.fill, { width: `${s.duration > 0 ? Math.min(1, s.position / s.duration) * 100 : 0}%`, backgroundColor: colors.primary }]} />
              </View>
            </PressableScale>
            <View style={styles.times}>
              <AppText variant="caption" color="textSecondary">{formatDuration(s.position * 1000)}</AppText>
              <AppText variant="caption" color="textSecondary">{formatDuration(s.duration * 1000)}</AppText>
            </View>
          </View>
          {s.failed ? <AppText variant="small" color="error" style={styles.center}>{t('bhakti.audioLoadFailed')}</AppText> : null}
          <View style={styles.controls}>
            <PressableScale onPress={s.toggleShuffle} accessibilityRole="button" accessibilityState={{ selected: s.shuffle }} accessibilityLabel={t('bhakti.shuffle')} style={styles.ctl}>
              <Shuffle size={22} color={s.shuffle ? colors.primary : colors.textSecondary} />
            </PressableScale>
            <PressableScale onPress={s.previous} accessibilityRole="button" accessibilityLabel={t('bhakti.previous')} style={styles.ctl}>
              <SkipBack size={30} color={colors.text} fill={colors.text} />
            </PressableScale>
            <PressableScale onPress={s.toggle} feedback accessibilityRole="button" accessibilityLabel={s.playing ? t('bhajan.playing') : t('bhajan.play')} style={[styles.big, { backgroundColor: colors.primary }]}>
              {s.playing ? <Pause size={34} color={colors.onPrimary} fill={colors.onPrimary} /> : <Play size={34} color={colors.onPrimary} fill={colors.onPrimary} />}
            </PressableScale>
            <PressableScale onPress={s.next} accessibilityRole="button" accessibilityLabel={t('bhakti.next')} style={styles.ctl}>
              <SkipForward size={30} color={colors.text} fill={colors.text} />
            </PressableScale>
            <PressableScale onPress={s.cycleRepeat} accessibilityRole="button" accessibilityState={{ selected: s.repeat !== 'off' }} accessibilityLabel={t('bhakti.repeat')} style={styles.ctl}>
              <RepeatIcon size={22} color={s.repeat !== 'off' ? colors.primary : colors.textSecondary} />
            </PressableScale>
          </View>
          <PressableScale onPress={() => open(track.compositionId)} accessibilityRole="button" style={[styles.textBtn, { backgroundColor: colors.primarySoft }]}>
            <AppText weight="semibold" style={{ color: colors.primary }}>{t('bhakti.prayerText')}</AppText>
          </PressableScale>
          {s.queue.length > 0 ? <AppText variant="small" weight="semibold" color="textSecondary">{t('bhakti.upNext').toUpperCase()}</AppText> : null}
        </>
      )}
    </View>
  );
  return (
    <AppScreen scroll={false} padded={false}>
      <FlatList
        data={track ? visible : []}
        keyExtractor={(q) => q.id}
        ListHeaderComponent={header}
        renderItem={({ item: q, index: i }) => (
          <PressableScale onPress={() => s.playQueue(s.queue, i)} accessibilityRole="button" accessibilityState={{ selected: i === s.index }}
            style={[styles.qRow, { backgroundColor: i === s.index ? colors.primarySoft : colors.card }]}>
            <View style={styles.grow}>
              <AppText weight={i === s.index ? 'semibold' : 'regular'} numberOfLines={1}>{q.title}</AppText>
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>{q.subtitle}</AppText>
            </View>
            <AppText variant="caption" color="textSecondary">{formatDuration(q.variant.durationMs)}</AppText>
          </PressableScale>
        )}
        ItemSeparatorComponent={Gap}
        onEndReached={() => visible.length < s.queue.length && setLimit((n) => n + PAGE_SIZE)}
        onEndReachedThreshold={0.5}
        contentContainerStyle={styles.listPad}
        showsVerticalScrollIndicator={false}
      />
    </AppScreen>
  );
}

const Gap = () => <View style={{ height: spacing.xs }} />;

const styles = StyleSheet.create({
  headerWrap: { gap: spacing.lg, paddingBottom: spacing.md },
  listPad: { paddingHorizontal: screenPadding, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  mono: { alignItems: 'center', justifyContent: 'center' },
  mini: { position: 'absolute', left: spacing.md, right: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  miniMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  miniBtn: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  miniTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  miniFill: { height: 3 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  artWrap: { alignItems: 'center' },
  titles: { gap: spacing.xs },
  trackHit: { height: 32, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ctl: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  big: { width: 76, height: 76, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  textBtn: { minHeight: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  queue: { gap: spacing.xs },
  qRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
});
