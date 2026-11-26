import { useRouter } from 'expo-router';
import { Footprints } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { formatKm } from '@/features/yatra/format';
import { useYatraStore } from '@/stores/yatra-store';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Persistent dock above the tab bar for ACTIVE activity, so it stays visible on every tab and
 * never depends on the screen that started it. Today it shows the journey-in-progress banner;
 * the audio mini player (Phase 07) will sit alongside it. It renders nothing when idle and shows
 * only real stored state — no placeholders. Recording itself lives in `core/`, not here, so
 * switching tabs can never interrupt it.
 */
export function ActivityDock() {
  return (
    <View>
      <JourneyStatusBanner />
    </View>
  );
}

function JourneyStatusBanner() {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const router = useRouter();
  const open = useYatraStore((s) => s.open);
  const refreshOpen = useYatraStore((s) => s.refreshOpen);
  const recording = open?.state === 'RECORDING';

  // keep the banner truthful on every tab while a journey is recording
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

  return (
    <PressableScale
      onPress={() => router.navigate('/yatra')}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${km}`}
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: colors.primary }]}
    >
      <Footprints size={20} color={colors.onPrimary} />
      <AppText weight="semibold" color="onPrimary" style={styles.grow} numberOfLines={1}>
        {label}
      </AppText>
      <AppText weight="semibold" color="onPrimary">
        {km}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  grow: { flex: 1 },
});
