import { LinearGradient } from 'expo-linear-gradient';
import { type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { GOLD_GRADIENT, GOLD_LABEL } from '@/theme/devotional';
import { useTheme } from '@/theme/ThemeProvider';
import { WebPressable } from './WebPressable';

export type WebButtonKind = 'primary' | 'gold' | 'glass' | 'quiet';

/**
 * The web button: `primary` (theme colour), `gold` (on the maroon hero), `glass` (translucent on imagery)
 * and `quiet` (outlined). Hover lifts it slightly, keyboard focus draws a ring, `disabled` dims it.
 */
export function WebButton({
  label,
  onPress,
  icon: Icon,
  kind = 'primary',
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  kind?: WebButtonKind;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const fg = kind === 'gold' ? GOLD_LABEL : kind === 'primary' ? colors.onPrimary : kind === 'glass' ? '#FFFFFF' : colors.primary;
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered, focused, pressed }) => [
        styles.button,
        kind === 'primary' && { backgroundColor: colors.primary },
        kind === 'glass' && { backgroundColor: withAlpha('#FFFFFF', hovered ? 0.26 : 0.16), borderColor: withAlpha('#FFFFFF', 0.4), borderWidth: 1 },
        kind === 'quiet' && { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: hovered ? colors.primarySoft : 'transparent' },
        { opacity: disabled ? 0.55 : 1, transform: [{ translateY: hovered && !disabled && !pressed ? -2 : 0 }] },
        { transitionProperty: 'transform, background-color, box-shadow', transitionDuration: '160ms' } as never,
        hovered && !disabled && kind !== 'quiet' && ({ boxShadow: '0 10px 24px rgba(0,0,0,0.22)' } as never),
        focused && ({ outline: `3px solid ${kind === 'gold' || kind === 'glass' ? '#FFFFFF' : colors.accent}`, outlineOffset: 2 } as never),
      ]}
    >
      {kind === 'gold' ? <LinearGradient colors={GOLD_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
      <View style={styles.row}>
        {Icon ? <Icon size={20} color={fg} strokeWidth={2.2} /> : null}
        <AppText variant="button" weight="bold" style={{ color: fg, flexShrink: 1 }} numberOfLines={2}>
          {label}
        </AppText>
      </View>
    </WebPressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, maxWidth: '100%', paddingHorizontal: 26, borderRadius: 999, overflow: 'hidden', alignSelf: 'flex-start', justifyContent: 'center', cursor: 'pointer' as never },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
});
