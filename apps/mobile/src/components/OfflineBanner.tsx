import { WifiOff } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useNetworkStatus } from '@/core/network/useNetworkStatus';
import { useTheme } from '@/theme/ThemeProvider';

/** Informational only: offline-first features keep working. Announced to screen readers. */
export function OfflineBanner() {
  const { isOffline } = useNetworkStatus();
  const { colors } = useTheme();
  const { t } = useTranslation();
  if (!isOffline) return null;

  return (
    <Animated.View
      entering={FadeInUp.duration(200)}
      exiting={FadeOutUp.duration(150)}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.separator }]}
    >
      <WifiOff size={16} color={colors.textSecondary} strokeWidth={2} />
      <AppText variant="caption" weight="medium" color="textSecondary" style={styles.text}>
        {t('states.offlineBanner')}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: 36,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1 },
});
