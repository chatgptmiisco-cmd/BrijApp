import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { useTheme } from '@/theme/ThemeProvider';

export const ONBOARDING_STEPS = 4;

interface OnboardingFrameProps {
  step: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  ctaLabel: string;
  onCta: () => void;
}

/** Shared layout for onboarding steps: progress dots, title, content, one primary action. */
export function OnboardingFrame({
  step,
  title,
  subtitle,
  children,
  ctaLabel,
  onCta,
}: OnboardingFrameProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <AppScreen edges={['top', 'bottom']}>
      <View
        accessible
        accessibilityLabel={t('onboarding.stepOf', { current: step, total: ONBOARDING_STEPS })}
        style={styles.dots}
      >
        {Array.from({ length: ONBOARDING_STEPS }, (_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor: i + 1 <= step ? colors.primary : colors.border,
                width: i + 1 === step ? 28 : 8,
              },
            ]}
          />
        ))}
      </View>
      <Animated.View entering={FadeInDown.duration(300)} style={styles.body}>
        <AppText variant="headline" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? <AppText color="textSecondary">{subtitle}</AppText> : null}
        <View style={styles.content}>{children}</View>
      </Animated.View>
      <PrimaryButton label={ctaLabel} onPress={onCta} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: spacing.xs, alignSelf: 'center', marginBottom: spacing.xl },
  dot: { height: 8, borderRadius: radius.pill },
  body: { gap: spacing.md, marginBottom: spacing.xl },
  content: { marginTop: spacing.md },
});
