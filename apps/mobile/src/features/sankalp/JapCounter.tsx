import { LinearGradient } from 'expo-linear-gradient';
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
import { GhostButton } from '@/components/Buttons';
import { useToast } from '@/components/Toast';
import { PressableScale } from '@/components/PressableScale';
import { haptic } from '@/core/haptics';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { MalaRing } from './MalaRing';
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
  const { colors, theme } = useTheme();
  const toast = useToast();
  const log = useSankalpStore((s) => s.log);
  const undoLast = useSankalpStore((s) => s.undoLast);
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
      <View style={styles.stage}>
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.halo, { backgroundColor: colors.accentSoft }]}
        >
          <MalaRing size={HALO} done={beadsInCurrent} />
        </View>
        <Animated.View style={bead}>
          <PressableScale
            onPress={onTap}
            disabled={disabled}
            scaleTo={0.94}
            accessibilityRole="button"
            accessibilityLabel={t('sankalp.japTap')}
            accessibilityHint={t('sankalp.japTapHint')}
            accessibilityValue={{ text: t('sankalp.japBeads', { n: beadsInCurrent }) }}
            style={[styles.button, { borderColor: colors.accentSoft, opacity: disabled ? 0.5 : 1 }]}
          >
            <LinearGradient
              colors={theme.gradients.primary}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={styles.fill}
            >
              <AppText variant="metric" color="onPrimary" accessibilityElementsHidden>
                {beadsInCurrent}
              </AppText>
              <AppText variant="small" color="onPrimary" accessibilityElementsHidden>
                {t('sankalp.japTap')}
              </AppText>
            </LinearGradient>
          </PressableScale>
        </Animated.View>
      </View>
      <AppText variant="bodyLarge" weight="semibold" accessibilityLiveRegion="polite">
        {t('sankalp.japMala', { n: malas + 1 })} · {t('sankalp.japBeads', { n: beadsInCurrent })}
      </AppText>
      <AppText variant="small" color="textSecondary">
        {t('sankalp.japTotalToday', { total })} · {t('ui.malasTotal', { count: malas })}
      </AppText>
      <GhostButton
        label={t('sankalp.undo')}
        disabled={disabled}
        onPress={() => {
          haptic.light();
          void undoLast(goalId).then((ok) => {
            if (!ok) toast.show(t('sankalp.nothingToUndo'));
          });
        }}
      />
    </View>
  );
}

const HALO = 264;
const BUTTON = 216;

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  stage: { width: HALO, height: HALO, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: HALO,
    height: HALO,
    borderRadius: HALO / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: BUTTON / 2,
    borderWidth: 6,
    overflow: 'hidden',
  },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
