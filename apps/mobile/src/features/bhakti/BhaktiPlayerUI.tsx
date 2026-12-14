import { useRouter, type Href } from 'expo-router';
import { Pause, Play, SkipForward, X } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { artworkUrl, type TrackRow } from './bhakti-api';
import { audioKind, localized, type AudioVariant, type LabelledOption } from './bhakti-logic';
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

export function Art({ uri, size, letter }: { uri: string | null; size: number; letter: string }) {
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
export function MiniPlayer({ lift = 0 }: { lift?: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const s = useBhaktiPlayer();
  const track = s.queue[s.index];
  if (!track) return null;
  const fraction = s.duration > 0 ? Math.min(1, s.position / s.duration) : 0;
  return (
    <View style={[styles.mini, { backgroundColor: colors.card, borderColor: colors.separator, bottom: insets.bottom + spacing.sm + lift }]}>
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

const styles = StyleSheet.create({
  grow: { flex: 1 },
  mono: { alignItems: 'center', justifyContent: 'center' },
  mini: { position: 'absolute', left: spacing.md, right: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  miniMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  miniBtn: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  miniTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  miniFill: { height: 3 },
});
