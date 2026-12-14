import { LinearGradient } from 'expo-linear-gradient';
import { Pause, Play } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { artworkUrl } from './bhakti-api';
import { formatDuration, localized, type Composition } from './bhakti-logic';
import { useBhaktiPlayer, type Track } from './bhakti-player';

/** Square picture of a prayer, or its first letter on a soft tile when no picture exists. */
function Tile({ uri, letter, style }: { uri: string | null; letter: string; style: object }) {
  const { colors } = useTheme();
  return uri ? (
    <Image source={{ uri }} style={style} accessibilityIgnoresInvertColors />
  ) : (
    <View style={[style, styles.mono, { backgroundColor: colors.primarySoft }]}>
      <AppText variant="title" display style={{ color: colors.primary }}>{letter}</AppText>
    </View>
  );
}

function usePlaying(track: Track) {
  const player = useBhaktiPlayer();
  const on = player.queue[player.index]?.id === track.id;
  return { player, on, playing: on && player.playing };
}

/** A recording as a large artwork card (grid view): duration and a play button over the picture. */
export function TrackCard({ track, queue, index, width }: { track: Track; queue: Track[]; index: number; width: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { player, on, playing } = usePlaying(track);
  return (
    <PressableScale
      onPress={() => (on ? player.toggle() : player.playQueue(queue, index))}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${track.title}, ${track.subtitle}: ${playing ? t('bhajan.playing') : t('bhajan.play')}`}
      style={{ width, gap: spacing.xs }}
    >
      <View>
        <Tile uri={track.artworkUri} letter={track.title.trim().charAt(0)} style={{ width, height: width, borderRadius: radius.lg }} />
        <View style={styles.badge}>
          <AppText variant="caption" weight="semibold" style={styles.badgeText}>{formatDuration(track.variant.durationMs)}</AppText>
        </View>
        <View style={[styles.cardPlay, { backgroundColor: colors.primary }]}>
          {playing ? <Pause size={18} color={colors.onPrimary} fill={colors.onPrimary} /> : <Play size={18} color={colors.onPrimary} fill={colors.onPrimary} />}
        </View>
      </View>
      <AppText weight="semibold" serif numberOfLines={2} style={on ? { color: colors.primary } : undefined}>{track.title}</AppText>
      <AppText variant="small" color="textSecondary" numberOfLines={1}>{track.subtitle}</AppText>
    </PressableScale>
  );
}

/** A recording as a list row (list view). */
export function TrackRow({ track, queue, index }: { track: Track; queue: Track[]; index: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { player, on, playing } = usePlaying(track);
  return (
    <PressableScale
      onPress={() => (on ? player.toggle() : player.playQueue(queue, index))}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${track.title}, ${track.subtitle}: ${playing ? t('bhajan.playing') : t('bhajan.play')}`}
      style={[styles.row, { backgroundColor: on ? colors.primarySoft : colors.card }]}
    >
      <Tile uri={track.artworkUri} letter={track.title.trim().charAt(0)} style={styles.tile} />
      <View style={styles.body}>
        <AppText weight="semibold" serif numberOfLines={1}>{track.title}</AppText>
        <AppText variant="small" color="textSecondary" numberOfLines={1}>{track.subtitle}</AppText>
        <AppText variant="caption" color="textSecondary">{formatDuration(track.variant.durationMs)}</AppText>
      </View>
      <View style={[styles.rowPlay, { backgroundColor: colors.primarySoft }]}>
        {playing ? <Pause size={18} color={colors.primary} fill={colors.primary} /> : <Play size={18} color={colors.primary} fill={colors.primary} />}
      </View>
    </PressableScale>
  );
}

/** A prayer as a large artwork card with its name over the picture (cards view). */
export function PrayerCard({ comp, deity, lang, width, onPress }: { comp: Composition; deity: string; lang: string; width: number; onPress: () => void }) {
  const { colors } = useTheme();
  const title = localized(comp.title, lang) ?? comp.id;
  const uri = artworkUrl(comp.artworkPath);
  const height = Math.round(width * 1.28);
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={{ width, height, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.primarySoft }}>
      <Tile uri={uri} letter={(deity || title).trim().charAt(0)} style={{ width, height }} />
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(20,12,10,0.82)']} style={styles.shade} pointerEvents="none" />
      <View style={styles.cardText} pointerEvents="none">
        <AppText weight="bold" serif numberOfLines={2} style={styles.onImage}>{title}</AppText>
        {deity ? <AppText variant="caption" numberOfLines={1} style={styles.onImageSoft}>{deity}</AppText> : null}
      </View>
    </PressableScale>
  );
}

/** A prayer as a compact A to Z row: its name in the reader's language and, on the right, the name in another script. */
export function PrayerRow({ comp, lang, onPress }: { comp: Composition; lang: string; onPress: () => void }) {
  const { colors } = useTheme();
  const title = localized(comp.title, lang) ?? comp.id;
  const other = lang === 'hi' ? comp.title.en : comp.title.hi;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={[styles.azRow, { borderBottomColor: colors.separator }]}>
      <AppText serif weight="semibold" numberOfLines={1} style={styles.body}>{title}</AppText>
      {other && other !== title ? <AppText variant="small" color="textSecondary" numberOfLines={1} style={styles.other}>{other}</AppText> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  mono: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', left: spacing.sm, bottom: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: 'rgba(20,12,10,0.7)' },
  badgeText: { color: '#FFFFFF' },
  cardPlay: { position: 'absolute', right: spacing.sm, bottom: spacing.sm, width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.sm, borderRadius: radius.lg, alignItems: 'center' },
  rowPlay: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 60, height: 60, borderRadius: radius.md },
  body: { flex: 1, gap: 2 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  cardText: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md, gap: 2 },
  onImage: { color: '#FFFFFF' },
  onImageSoft: { color: '#E8DCCD' },
  azRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth },
  other: { maxWidth: '45%' },
});
