import { useEffect } from 'react';
import { Platform, StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { radius } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/** Linear progress. `value` is 0..1 (extra progress is shown full, never discarded elsewhere). */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const { colors } = useTheme();
  const { duration } = useMotion();
  const progress = useSharedValue(clamp01(value));

  useEffect(() => {
    progress.set(withTiming(clamp01(value), { duration: duration('base') }));
  }, [value, duration, progress]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` as DimensionValue }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamp01(value) * 100) }}
      style={[styles.track, { backgroundColor: colors.primarySoft }]}
    >
      <Animated.View style={[styles.fill, { backgroundColor: colors.primary }, fill]} />
    </View>
  );
}

interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  /** Text shown in the centre, e.g. "12 / 21". Do not rely on colour alone to convey progress. */
  centerText?: string;
}

/** Circular progress (e.g. Sankalp). Animated stroke; static when motion is reduced. */
/** Web: react-native-svg turns `origin` into an invalid DOM attribute, so the ring is turned with CSS instead. */
const WEB_START_AT_TOP = { transform: [{ rotate: '-90deg' }] } as const;

export function ProgressRing({
  value,
  size = 96,
  strokeWidth = 10,
  label,
  centerText,
}: ProgressRingProps) {
  const { colors } = useTheme();
  const { duration } = useMotion();
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const progress = useSharedValue(clamp01(value));

  useEffect(() => {
    progress.set(
      withTiming(clamp01(value), {
        duration: duration('slow'),
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [value, duration, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamp01(value) * 100) }}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={[StyleSheet.absoluteFill, Platform.OS === 'web' && WEB_START_AT_TOP]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.primarySoft}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.primary}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          fill="none"
          {...(Platform.OS === 'web' ? {} : { rotation: -90, origin: `${size / 2}, ${size / 2}` })}
        />
      </Svg>
      </View>
      {centerText ? (
        <AppText variant={size >= 110 ? 'title' : 'small'} weight="semibold" align="center">
          {centerText}
        </AppText>
      ) : null}
    </View>
  );
}

/** Pulsing placeholder for content that is loading. Static when motion is reduced. */
export function SkeletonLoader({
  width = '100%',
  height = 16,
  borderRadius = radius.sm,
}: {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
}) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      opacity.set(0.7);
      return;
    }
    opacity.set(
      withRepeat(
        withSequence(withTiming(0.45, { duration: 800 }), withTiming(1, { duration: 800 })),
        -1,
      ),
    );
  }, [reduced, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius, backgroundColor: colors.surface }, style]}
    />
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
