import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { elevation, radius, spacing } from '@mera-braj/design-tokens';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';

interface CardProps {
  children: ReactNode;
  /** Makes the whole card a button. Provide a label for screen readers. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

function shadow(color: string) {
  const e = elevation.card;
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: color,
      shadowOpacity: e.shadowOpacity,
      shadowRadius: e.shadowRadius,
      shadowOffset: { width: 0, height: e.shadowOffsetY },
    },
    default: { elevation: e.elevation, shadowColor: color },
  });
}

/** Raised content surface, optionally tappable. */
export function SpiritualCard({
  children,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
}: CardProps) {
  const { colors } = useTheme();
  const base: StyleProp<ViewStyle> = [
    styles.card,
    { backgroundColor: colors.card, borderColor: colors.border },
    shadow(colors.text),
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <PressableScale
      onPress={onPress}
      feedback
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={base}
    >
      {children}
    </PressableScale>
  );
}

/** Card with a soft theme-derived gradient wash. */
export function GradientCard({
  children,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
}: CardProps) {
  const { theme, colors } = useTheme();
  const inner = (
    <LinearGradient
      colors={theme.gradients.card}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, styles.gradientFill, { borderColor: colors.border }, style]}
    >
      {children}
    </LinearGradient>
  );
  if (!onPress) return inner;
  return (
    <PressableScale
      onPress={onPress}
      feedback
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
    >
      {inner}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  gradientFill: { overflow: 'hidden' },
});
