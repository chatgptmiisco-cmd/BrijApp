import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { useEntering, useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

export const ONBOARDING_STEPS = 4;

interface OnboardingFrameProps {
  step: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  ctaLabel: string;
  onCta: () => void;
  /** Optional decorative element shown above the title. */
  illustration?: ReactNode;
}

function Dot({ index, step }: { index: number; step: number }) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const active = index + 1 === step;
  const reached = index + 1 <= step;
  const style = useAnimatedStyle(() => {
    const width = active ? 28 : 8;
    return { width: reduced ? width : withTiming(width, { duration: 260 }) };
  }, [active, reduced]);
  return (
    <Animated.View
      style={[styles.dot, { backgroundColor: reached ? colors.primary : colors.border }, style]}
    />
  );
}

/** Shared layout for onboarding steps: animated progress dots, title, content, one primary action. */
export function OnboardingFrame({
  step,
  title,
  subtitle,
  children,
  ctaLabel,
  onCta,
  illustration,
}: OnboardingFrameProps) {
  const { t } = useTranslation();
  const enter = useEntering();
  return (
    <AppScreen edges={['top', 'bottom']}>
      <View
        accessible
        accessibilityLabel={t('onboarding.stepOf', { current: step, total: ONBOARDING_STEPS })}
        style={styles.dots}
      >
        {Array.from({ length: ONBOARDING_STEPS }, (_, i) => (
          <Dot key={i} index={i} step={step} />
        ))}
      </View>
      <Animated.View entering={enter(0)} style={styles.body}>
        {illustration ? <View style={styles.illustration}>{illustration}</View> : null}
        <AppText variant="headline" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? <AppText color="textSecondary">{subtitle}</AppText> : null}
        <View style={styles.content}>{children}</View>
      </Animated.View>
      <Animated.View entering={enter(2)}>
        <PrimaryButton label={ctaLabel} onPress={onCta} />
      </Animated.View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    alignSelf: 'center',
    marginVertical: spacing.lg,
  },
  dot: { height: 8, borderRadius: radius.pill },
  body: { gap: spacing.md, marginBottom: spacing.xl },
  illustration: { alignItems: 'flex-start', marginBottom: spacing.xs },
  content: { marginTop: spacing.md },
});
