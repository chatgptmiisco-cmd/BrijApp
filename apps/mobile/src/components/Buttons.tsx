import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { type ReactNode } from 'react';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** Optional leading icon element (already coloured by the caller via `useTheme`). */
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** Spoken instead of `label` when the label alone is ambiguous. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

const MIN_HEIGHT = 52; // >= 48 dp Android / 44 pt iOS touch target

export function PrimaryButton({
  label,
  onPress,
  icon,
  loading,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { theme, colors } = useTheme();
  const inactive = disabled || loading;
  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      feedback
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={[{ opacity: disabled ? 0.55 : 1 }, style]}
    >
      <LinearGradient
        colors={theme.gradients.primary}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.base}
      >
        {loading ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <View style={styles.content}>
            {icon}
            <AppText variant="bodyLarge" weight="semibold" color="onPrimary" numberOfLines={2}>
              {label}
            </AppText>
          </View>
        )}
      </LinearGradient>
    </PressableScale>
  );
}

export function SecondaryButton({
  label,
  onPress,
  icon,
  loading,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || loading;
  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      feedback
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={[
        styles.base,
        { borderWidth: 1.5, borderColor: colors.primary, opacity: disabled ? 0.55 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <View style={styles.content}>
          {icon}
          <AppText variant="bodyLarge" weight="semibold" color="primary" numberOfLines={2}>
            {label}
          </AppText>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_HEIGHT,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'center',
  },
});
