import { Check, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Borderless grouped list in the native settings style: one soft surface, rows divided by hairlines,
 * an optional small section label above and a footnote below. Replaces "one bordered card per row".
 */
export function ListGroup({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={styles.group}>
      {title ? (
        <AppText
          variant="caption"
          weight="semibold"
          color="textSecondary"
          accessibilityRole="header"
          style={styles.title}
        >
          {title.toUpperCase()}
        </AppText>
      ) : null}
      <View style={[styles.surface, { backgroundColor: colors.card }]}>
        {rows.map((row, index) => (
          <View key={row.key ?? index}>
            {row}
            {index < rows.length - 1 ? (
              <View style={[styles.separator, { backgroundColor: colors.separator }]} />
            ) : null}
          </View>
        ))}
      </View>
      {footer ? (
        <AppText variant="caption" color="textSecondary" style={styles.footer}>
          {footer}
        </AppText>
      ) : null}
    </View>
  );
}

interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  /** Right-aligned secondary value (e.g. the current setting). */
  value?: string;
  /** Replaces the chevron, e.g. a <Toggle />. A row with a custom trailing is not itself pressable. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Choice mode: shows a check when true and an empty slot when false (instead of a chevron). */
  selected?: boolean;
  destructive?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

export function ListRow({
  title,
  subtitle,
  icon: Icon,
  value,
  trailing,
  onPress,
  selected,
  destructive,
  accessibilityLabel,
  accessibilityHint,
}: ListRowProps) {
  const { colors } = useTheme();
  const tint = destructive ? colors.error : colors.primary;
  const inner = (
    <View style={styles.row}>
      {Icon ? (
        <View
          style={[
            styles.iconWell,
            { backgroundColor: destructive ? colors.surface : colors.primarySoft },
          ]}
        >
          <Icon size={19} color={tint} strokeWidth={2} />
        </View>
      ) : null}
      <View style={styles.text}>
        <AppText variant="body" weight="medium" color={destructive ? 'error' : 'text'}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="small" color="textSecondary" numberOfLines={1} style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {selected !== undefined ? (
        selected ? (
          <Check size={20} color={colors.primary} strokeWidth={3} />
        ) : (
          <View style={styles.checkSlot} />
        )
      ) : (
        (trailing ??
        (onPress ? <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2} /> : null))
      )}
    </View>
  );
  if (!onPress || trailing) return inner;
  return (
    <PressableScale
      onPress={onPress}
      feedback
      scaleTo={0.99}
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityState={selected === undefined ? undefined : { selected }}
      accessibilityLabel={accessibilityLabel ?? (value ? `${title}, ${value}` : title)}
      accessibilityHint={accessibilityHint ?? subtitle}
    >
      {inner}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  title: { paddingHorizontal: spacing.xs, letterSpacing: 0.6 },
  footer: { paddingHorizontal: spacing.xs },
  surface: { borderRadius: radius.xl, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.lg + 36 + spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  iconWell: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 1 },
  value: { maxWidth: '45%' },
  checkSlot: { width: 20, height: 20 },
});
