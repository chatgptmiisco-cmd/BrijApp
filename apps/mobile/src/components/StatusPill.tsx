import { StyleSheet, View } from 'react-native';
import { mix, radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

export type PillTone = 'neutral' | 'primary' | 'success' | 'warning' | 'error';

/**
 * Compact status indicator: a coloured dot plus a text label on a faint tint. The label is always
 * present, so status is never conveyed by colour alone.
 */
export function StatusPill({
  label,
  tone = 'neutral',
  dot = true,
  centered = false,
}: {
  label: string;
  tone?: PillTone;
  dot?: boolean;
  /** Centre the pill inside a column (pills are start-aligned by default). */
  centered?: boolean;
}) {
  const { colors } = useTheme();
  const toneColor =
    tone === 'primary'
      ? colors.primary
      : tone === 'success'
        ? colors.success
        : tone === 'warning'
          ? colors.warning
          : tone === 'error'
            ? colors.error
            : colors.textSecondary;
  const background = tone === 'primary' ? colors.primarySoft : mix(colors.card, toneColor, 0.12);

  return (
    <View
      style={[styles.pill, { backgroundColor: background }, centered && styles.centered]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: toneColor }]} /> : null}
      <AppText variant="caption" weight="semibold" numberOfLines={1} maxScale={1.3}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs + 2,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.xs + 1,
  },
  centered: { alignSelf: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
