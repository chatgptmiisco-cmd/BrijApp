import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { PressableScale } from '@/components/PressableScale';
import { useEntering, useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

export const ONBOARDING_STEPS = 4;

function Dot({ index, step }: { index: number; step: number }) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const active = index + 1 === step;
  const reached = index + 1 <= step;
  const style = useAnimatedStyle(() => {
    const width = active ? 30 : 9;
    return { width: reduced ? width : withTiming(width, { duration: 260 }) };
  }, [active, reduced]);
  return <Animated.View style={[styles.dot, { backgroundColor: reached ? colors.primary : colors.border }, style]} />;
}

/** The four progress dots: the current step is the long one, the steps already passed are filled. */
export function ProgressDots({ step }: { step: number }) {
  const { t } = useTranslation();
  return (
    <View accessible accessibilityLabel={t('onboarding.stepOf', { current: step, total: ONBOARDING_STEPS })} style={styles.dots}>
      {Array.from({ length: ONBOARDING_STEPS }, (_, i) => (
        <Dot key={i} index={i} step={step} />
      ))}
    </View>
  );
}

interface OnboardingFrameProps {
  step: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  ctaLabel: string;
  onCta: () => void;
  /** Something above the title (a picture). */
  illustration?: ReactNode;
  /** Centre the title and subtitle (the picture pages); otherwise they sit at the left. */
  centered?: boolean;
  /** Shows "Skip" at the top right. */
  onSkip?: () => void;
  /** Extra controls under the main button. */
  below?: ReactNode;
  /** Replaces the round back button's default (go to the previous route), e.g. to step back inside one screen. */
  onBack?: () => void;
}

/**
 * Shared layout of onboarding steps 2 to 4 (the approved design): a round back button, the progress dots, an optional Skip, the title
 * and content, and the main button pinned at the bottom.
 */
export function OnboardingFrame({ step, title, subtitle, children, ctaLabel, onCta, illustration, centered = false, onSkip, below, onBack }: OnboardingFrameProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const enter = useEntering();
  const align = centered ? 'center' : 'left';
  return (
    <AppScreen edges={['top', 'bottom']} scroll={false}>
      <View style={styles.fill}>
        <View style={styles.bar}>
          {step > 1 ? (
            <PressableScale onPress={onBack ?? (() => router.back())} accessibilityRole="button" accessibilityLabel={t('common.back')} style={[styles.back, { backgroundColor: colors.card, borderColor: colors.separator }]}>
              <ChevronLeft size={20} color={colors.text} />
            </PressableScale>
          ) : (
            <View style={styles.back} />
          )}
          <ProgressDots step={step} />
          {onSkip ? (
            <PressableScale onPress={onSkip} accessibilityRole="button" style={styles.skip}>
              <AppText variant="small" weight="bold" color="primary">{t('onboarding.skip')}</AppText>
            </PressableScale>
          ) : (
            <View style={styles.skip} />
          )}
        </View>
        <ScrollView style={styles.fill} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Animated.View entering={enter(0)} style={styles.body}>
            {illustration}
            <AppText variant="headline" display align={align} accessibilityRole="header">
              {title}
            </AppText>
            {subtitle ? <AppText color="textSecondary" align={align}>{subtitle}</AppText> : null}
            <View style={styles.content}>{children}</View>
          </Animated.View>
        </ScrollView>
        <Animated.View entering={enter(2)} style={styles.cta}>
          <PrimaryButton label={ctaLabel} onPress={onCta} />
          {below}
        </Animated.View>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.sm, paddingBottom: spacing.md },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  skip: { width: 40, minHeight: 40, alignItems: 'flex-end', justifyContent: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  dot: { height: 9, borderRadius: radius.pill },
  scroll: { paddingBottom: spacing.lg },
  body: { gap: spacing.md, paddingTop: spacing.md },
  content: { marginTop: spacing.sm },
  cta: { gap: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.sm },
});
