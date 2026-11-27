import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { usePlaybackStore } from '@/features/shravan/playback-store';
import { MiniPlayerBar } from '@/features/shravan/ShravanScreens';
import { formatDuration, formatKm } from '@/features/yatra/format';
import { useYatraStore } from '@/stores/yatra-store';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Persistent dock above the tab bar for ACTIVE activity. Each activity is one compact strip; strips
 * stack with a small gap, so a recording strip and (Phase 07) an audio strip coexist without
 * overlapping any screen content: the dock is part of the tab bar's own layout, not an overlay.
 * It renders nothing when idle and shows only real stored state.
 */
export function ActivityDock() {
  const open = useYatraStore((s) => s.open);
  const audio = usePlaybackStore((s) => s.current);
  if (!open && !audio) return null;
  return (
    <View style={styles.dock}>
      {open ? <JourneyStrip /> : null}
      {audio ? <MiniPlayerBar /> : null}
    </View>
  );
}

function PulseDot({ active, tone }: { active: boolean; tone: 'onPrimary' | 'primary' }) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (active && !reduced) {
      opacity.set(
        withRepeat(
          withSequence(
            withTiming(0.25, { duration: 700, easing: Easing.inOut(Easing.ease) }),
            withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }),
          ),
          -1,
        ),
      );
    } else {
      opacity.set(1);
    }
  }, [active, reduced, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[styles.dot, { backgroundColor: colors[tone] }, style]}
    />
  );
}

function JourneyStrip() {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const router = useRouter();
  const open = useYatraStore((s) => s.open);
  const refreshOpen = useYatraStore((s) => s.refreshOpen);
  const recording = open?.state === 'RECORDING';

  // keep the strip truthful on every tab while a journey is recording
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => void refreshOpen(), 3000);
    return () => clearInterval(id);
  }, [recording, refreshOpen]);

  if (!open) return null;
  const label =
    open.state === 'RECORDING'
      ? t('yatra.recording')
      : open.state === 'PAUSED'
        ? t('yatra.pausedState')
        : open.state === 'INTERRUPTED'
          ? t('yatra.interruptedState')
          : t('yatra.reviewTitle');
  const km = t('yatra.km', { value: formatKm(open.distanceM, intlLocaleFor(language)) });
  const time = formatDuration(open.activeMs);
  // solid while recording; a quiet tint while paused / interrupted / finishing
  const textTone = recording ? 'onPrimary' : 'primary';

  return (
    <PressableScale
      onPress={() => router.navigate('/yatra')}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${km}. ${time}`}
      accessibilityLiveRegion="polite"
      style={[styles.strip, { backgroundColor: recording ? colors.primary : colors.primarySoft }]}
    >
      <PulseDot active={recording} tone={textTone} />
      <AppText variant="small" weight="bold" color={textTone} numberOfLines={1} maxScale={1.3}>
        {label}
      </AppText>
      <View style={styles.grow} />
      <AppText variant="small" weight="semibold" color={textTone} numberOfLines={1} maxScale={1.3}>
        {km} · {time}
      </AppText>
      <ChevronRight size={16} color={colors[textTone]} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  dock: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
  },
  grow: { flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
