import { useFocusEffect } from 'expo-router';
import { Heart, Mic, Pause, Play } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { optionalModules } from '@/core/native/optional-modules';
import { useIdentityStore } from '@/stores/identity-store';
import { useTheme } from '@/theme/ThemeProvider';
import { bhajanRepository, type Bhajan } from './bhajan-repository';
import { formatDuration } from './bhajan-format';

/** The person's bhajans, re-read whenever the screen is shown. `items` is null until first loaded. */
export function useBhajans() {
  const ownerId = useIdentityStore((s) => s.ownerId);
  const [items, setItems] = useState<Bhajan[] | null>(null);
  const reload = useCallback(async () => {
    if (!ownerId) return;
    setItems(await bhajanRepository.list(ownerId));
  }, [ownerId]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return { items, reload, ownerId };
}

/** Play/pause, a tappable progress bar to seek, and the elapsed and total time of one recording. */
export function BhajanPlayer({ uri, label, onDuration }: { uri: string; label: string; onDuration?: (ms: number) => void }) {
  const audio = optionalModules.audio();
  if (!audio) return null;
  return <PlayerInner audio={audio} uri={uri} label={label} onDuration={onDuration} />;
}

function PlayerInner({ audio, uri, label, onDuration }: { audio: typeof import('expo-audio'); uri: string; label: string; onDuration?: (ms: number) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const player = audio.useAudioPlayer(uri);
  const status = audio.useAudioPlayerStatus(player);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    void audio.setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
  }, [audio]);

  const duration = status.duration > 0 ? status.duration : 0;
  // The real length of the file, reported once it is loaded (lets the caller correct a wrongly saved length).
  useEffect(() => {
    if (duration > 0) onDuration?.(duration * 1000);
  }, [duration, onDuration]);
  const fraction = duration > 0 ? Math.min(1, status.currentTime / duration) : 0;

  const toggle = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (duration > 0 && status.currentTime >= duration - 0.15) void player.seekTo(0);
    player.play();
  };

  return (
    <View style={[styles.player, { backgroundColor: colors.card, borderColor: colors.separator }]}>
      <PressableScale
        onPress={toggle}
        feedback
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${status.playing ? t('bhajan.playing') : t('bhajan.play')}`}
        style={[styles.playDisc, { backgroundColor: colors.primary }]}
      >
        {status.playing ? (
          <Pause size={26} color={colors.onPrimary} fill={colors.onPrimary} />
        ) : (
          <Play size={26} color={colors.onPrimary} fill={colors.onPrimary} />
        )}
      </PressableScale>
      <View style={styles.playBody}>
        <AppText variant="small" weight="semibold" numberOfLines={1}>
          {label}
        </AppText>
        <PressableScale
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
          onPress={(e) => {
            if (width > 0 && duration > 0) void player.seekTo((e.nativeEvent.locationX / width) * duration);
          }}
          scaleTo={1}
          accessibilityRole="adjustable"
          accessibilityLabel={`${formatDuration(status.currentTime * 1000)} / ${formatDuration(duration * 1000)}`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const step = e.nativeEvent.actionName === 'increment' ? 10 : -10;
            void player.seekTo(Math.max(0, Math.min(duration, status.currentTime + step)));
          }}
          style={styles.trackHit}
        >
          <View style={[styles.track, { backgroundColor: colors.separator }]}>
            <View style={[styles.trackFill, { width: `${fraction * 100}%`, backgroundColor: colors.primary }]} />
          </View>
        </PressableScale>
        <View style={styles.times}>
          <AppText variant="caption" color="textSecondary">
            {formatDuration(status.currentTime * 1000)}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {formatDuration(duration * 1000)}
          </AppText>
        </View>
      </View>
    </View>
  );
}

export function BhajanRow({
  bhajan,
  sub,
  onPress,
}: {
  bhajan: Bhajan;
  sub: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      feedback
      accessibilityRole="button"
      accessibilityLabel={`${bhajan.title}, ${sub}`}
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.separator }]}
    >
      <View style={[styles.disc, { backgroundColor: colors.primarySoft }]}>
        <Mic size={22} color={colors.primary} />
      </View>
      <View style={styles.rowText}>
        <AppText variant="bodyLarge" display color="heading" numberOfLines={1}>
          {bhajan.title}
        </AppText>
        <AppText variant="small" color="textSecondary" numberOfLines={1}>
          {sub}
        </AppText>
      </View>
      {bhajan.favourite ? <Heart size={18} color={colors.primary} fill={colors.primary} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  player: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  playDisc: { width: 60, height: 60, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  playBody: { flex: 1, gap: 2 },
  trackHit: { height: 32, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, minHeight: 68 },
  disc: { width: 46, height: 46, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
});
