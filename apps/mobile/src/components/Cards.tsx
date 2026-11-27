import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { elevation, radius, spacing } from '@mera-braj/design-tokens';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Card tones (the app deliberately has several, not one bordered box everywhere):
 *  - `plain`   quiet surface with a hairline edge. The default.
 *  - `raised`  plain plus a soft shadow, for the one or two things that should float.
 *  - `tinted`  faint primary wash, no edge: selected or highlighted information.
 *  - `accent`  faint accent wash, no edge: illustrated or decorative information.
 */
export type CardTone = 'plain' | 'raised' | 'tinted' | 'accent';

interface CardProps {
  children: ReactNode;
  tone?: CardTone;
  /** Makes the whole card a button. Provide a label for screen readers. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

function shadow(color: string): ViewStyle {
  const e = elevation.card;
  return (
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: color,
        shadowOpacity: e.shadowOpacity * 0.7,
        shadowRadius: e.shadowRadius,
        shadowOffset: { width: 0, height: e.shadowOffsetY },
      },
      default: { elevation: 3, shadowColor: color },
    }) ?? {}
  );
}

/** Content surface, optionally tappable. */
export function SpiritualCard({
  children,
  tone = 'plain',
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
}: CardProps) {
  const { colors } = useTheme();
  const toneStyle: ViewStyle =
    tone === 'tinted'
      ? { backgroundColor: colors.primarySoft }
      : tone === 'accent'
        ? { backgroundColor: colors.accentSoft }
        : {
            backgroundColor: colors.card,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: colors.separator,
          };
  const base: StyleProp<ViewStyle> = [
    styles.card,
    toneStyle,
    tone === 'raised' ? shadow(colors.text) : null,
    style,
  ];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <PressableScale
      onPress={onPress}
      feedback
      scaleTo={0.985}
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
}: Omit<CardProps, 'tone'>) {
  const { theme } = useTheme();
  const inner = (
    <LinearGradient
      colors={theme.gradients.card}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, styles.gradientFill, style]}
    >
      {children}
    </LinearGradient>
  );
  if (!onPress) return inner;
  return (
    <PressableScale
      onPress={onPress}
      feedback
      scaleTo={0.985}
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
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  gradientFill: { overflow: 'hidden' },
});
