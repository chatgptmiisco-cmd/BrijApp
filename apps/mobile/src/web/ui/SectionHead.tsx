import { ArrowRight } from 'lucide-react-native';
import { track } from './tracking';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { WebPressable } from './WebPressable';
import { useBreakpoint } from './breakpoints';

/** Section heading: gold kicker, editorial serif title, optional line of copy and an optional link on the right. */
export function SectionHead({
  kicker,
  title,
  subtitle,
  action,
  onAction,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  const { isMobile } = useBreakpoint();
  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        {kicker ? (
          <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
            {kicker.toUpperCase()}
          </AppText>
        ) : null}
        <AppText display variant="headline" color="heading" role="heading" aria-level={2} style={isMobile ? { fontSize: 26, lineHeight: 36 } : { fontSize: 34, lineHeight: 44 }}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="bodyLarge" color="textSecondary" serif style={styles.sub}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {action && onAction ? (
        <WebPressable
          accessibilityRole="link"
          onPress={onAction}
          style={({ hovered, focused }) => [styles.action, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}` } as never)]}
        >
          <AppText variant="button" weight="bold" color="primary">
            {action}
          </AppText>
          <ArrowRight size={18} color={colors.primary} />
        </WebPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' },
  texts: { gap: 6, flexShrink: 1, maxWidth: 720 },
  sub: { marginTop: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, cursor: 'pointer' as never },
});
