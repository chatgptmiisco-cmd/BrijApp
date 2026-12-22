import { RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { restartToApplyUpdate } from './update-service';
import { useAppUpdate } from './use-app-update';

/**
 * A quiet bar at the top once a new version has been downloaded: Restart now, or Later (it is then used at the next launch).
 * It appears only when an update is really waiting; nothing is shown while checking or when there is none.
 */
export function UpdateBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { state } = useAppUpdate();
  const [dismissed, setDismissed] = useState(false);
  if (state !== 'ready' || dismissed) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + spacing.sm }]}>
      <View style={[styles.bar, { backgroundColor: colors.primary }]} accessibilityLiveRegion="polite">
        <RefreshCw size={18} color={colors.onPrimary} />
        <AppText variant="small" weight="semibold" style={[styles.text, { color: colors.onPrimary }]}>{t('updates.ready')}</AppText>
        <PressableScale onPress={() => setDismissed(true)} accessibilityRole="button" style={styles.btn}>
          <AppText variant="small" style={{ color: colors.onPrimary }}>{t('updates.later')}</AppText>
        </PressableScale>
        <PressableScale onPress={() => void restartToApplyUpdate()} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.card }]}>
          <AppText variant="small" weight="bold" style={{ color: colors.primary }}>{t('updates.restart')}</AppText>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, zIndex: 50 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.xl, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  text: { flex: 1 },
  btn: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
