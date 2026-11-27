import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { type LucideIcon } from 'lucide-react-native';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';

interface IconButtonProps {
  icon: LucideIcon;
  /** Required: icon-only controls must have a spoken label. */
  accessibilityLabel: string;
  onPress: () => void;
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** 42-unit round icon button; `hitSlop` brings the touch area to 50 (Android 48 dp / iOS 44 pt). */
export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  size = 22,
  disabled,
  style,
}: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      feedback
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={4}
      style={[styles.base, { backgroundColor: colors.surface, opacity: disabled ? 0.5 : 1 }, style]}
    >
      <Icon size={size} color={colors.text} strokeWidth={2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
