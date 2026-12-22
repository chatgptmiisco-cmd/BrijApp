import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText, type TextColorRole } from '@/components/AppText';
import { BrijSpinner } from '@/components/BrijLoader';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** Optional leading icon element (already coloured by the caller via `useTheme`). */
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** `md` (default, 52) for primary actions; `sm` (44) for compact, secondary placements. */
  size?: 'md' | 'sm';
  /** Spoken instead of `label` when the label alone is ambiguous. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

// >= 48 dp Android / 44 pt iOS touch target on the default size
const HEIGHT = { md: 52, sm: 44 } as const;

function Content({
  label,
  icon,
  loading,
  color,
  spinner,
}: {
  label: string;
  icon: ReactNode;
  loading: boolean | undefined;
  color: TextColorRole;
  spinner: string;
}) {
  if (loading) return <BrijSpinner color={spinner} />;
  return (
    <View style={styles.content}>
      {icon}
      <AppText variant="button" color={color} numberOfLines={2} align="center">
        {label}
      </AppText>
    </View>
  );
}

function usePress(onPress: () => void, loading: boolean | undefined, disabled: boolean | undefined) {
  const inactive = !!disabled || !!loading;
  return { inactive, handler: inactive ? undefined : onPress };
}

/** The one primary action on a screen: brand gradient, light text. */
export function PrimaryButton({
  label,
  onPress,
  icon,
  loading,
  disabled,
  size = 'md',
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { theme, colors } = useTheme();
  const { inactive } = usePress(onPress, loading, disabled);
  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      feedback
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={[{ opacity: disabled ? 0.5 : 1 }, style]}
    >
      <LinearGradient
        colors={theme.gradients.primary}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.base, { minHeight: HEIGHT[size] }]}
      >
        <Content
          label={label}
          icon={icon}
          loading={loading}
          color="onPrimary"
          spinner={colors.onPrimary}
        />
      </LinearGradient>
    </PressableScale>
  );
}

/** Quiet tonal action: a soft primary wash with primary text. No outline. */
export function SecondaryButton({
  label,
  onPress,
  icon,
  loading,
  disabled,
  size = 'md',
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const { inactive } = usePress(onPress, loading, disabled);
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
        { minHeight: HEIGHT[size], backgroundColor: colors.primarySoft },
        { opacity: disabled ? 0.5 : 1 },
        style,
      ]}
    >
      <Content label={label} icon={icon} loading={loading} color="primary" spinner={colors.primary} />
    </PressableScale>
  );
}

/** Text-only action for low-emphasis placements (links, "skip"). */
export function GhostButton({
  label,
  onPress,
  icon,
  disabled,
  accessibilityLabel,
  accessibilityHint,
  style,
}: Omit<ButtonProps, 'loading' | 'size'>) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      feedback
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.ghost, { opacity: disabled ? 0.5 : 1 }, style]}
    >
      <Content label={label} icon={icon} loading={false} color="primary" spinner={colors.primary} />
    </PressableScale>
  );
}

/** Destructive action (discard, delete): soft error wash. Always used behind a confirmation. */
export function DestructiveButton({
  label,
  onPress,
  icon,
  loading,
  disabled,
  size = 'md',
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const { inactive } = usePress(onPress, loading, disabled);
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
        { minHeight: HEIGHT[size], backgroundColor: colors.card, borderColor: colors.error },
        styles.outlined,
        { opacity: disabled ? 0.5 : 1 },
        style,
      ]}
    >
      <Content label={label} icon={icon} loading={loading} color="error" spinner={colors.error} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlined: { borderWidth: 1.5 },
  ghost: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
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
