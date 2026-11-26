import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useToast } from '@/components/Toast';
import { PressableScale } from '@/components/PressableScale';
import { haptic } from '@/core/haptics';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { completedMala, malaProgress } from './sankalp-logic';

interface JapCounterProps {
  goalId: string;
  /** Net total for the goal's current period (derived from the ledger). */
  total: number;
  disabled?: boolean;
}

/**
 * Digital mala. Every tap is applied instantly and appended to the durable ledger (serialised, in
 * order); if a write fails the count is rolled back and the user is told, so the number on screen
 * is never one that was not saved. Touch feedback follows the user's setting; no sound, no forced
 * vibration, no microphone.
 */
export function JapCounter({ goalId, total, disabled }: JapCounterProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const toast = useToast();
  const log = useSankalpStore((s) => s.log);
  const { reduced, spring } = useMotion();
  const bump = useSharedValue(1);
  const bead = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));

  const { malas, beadsInCurrent } = malaProgress(total);

  const onTap = () => {
    haptic.light();
    if (!reduced) bump.set(withSequence(withSpring(1.05, spring), withSpring(1, spring)));
    void log(goalId, 1, 'jap').then((ok) => {
      if (!ok) toast.show(t('sankalp.saveError'), 'error');
      else if (completedMala(total + 1)) haptic.success();
    });
  };

  return (
    <View style={styles.wrap}>
      <Animated.View style={bead}>
        <PressableScale
          onPress={onTap}
          disabled={disabled}
          scaleTo={0.94}
          accessibilityRole="button"
          accessibilityLabel={t('sankalp.japTap')}
          accessibilityHint={t('sankalp.japTapHint')}
          accessibilityValue={{ text: t('sankalp.japBeads', { n: beadsInCurrent }) }}
          style={[
            styles.button,
            {
              backgroundColor: colors.primary,
              borderColor: colors.accent,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
        >
          <AppText variant="display" color="onPrimary" accessibilityElementsHidden>
            {beadsInCurrent}
          </AppText>
          <AppText variant="small" color="onPrimary" accessibilityElementsHidden>
            {t('sankalp.japTap')}
          </AppText>
        </PressableScale>
      </Animated.View>
      <AppText weight="semibold" accessibilityLiveRegion="polite">
        {t('sankalp.japMala', { n: malas + 1 })} · {t('sankalp.japBeads', { n: beadsInCurrent })}
      </AppText>
      <AppText variant="small" color="textSecondary">
        {t('sankalp.japTotalToday', { total })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  button: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
