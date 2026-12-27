import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { withAlpha } from '@mera-braj/design-tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { CONTENT_MAX, useBreakpoint } from './breakpoints';

/** Horizontal page gutter for each layout class. */
export function useGutter(): number {
  const { bp } = useBreakpoint();
  return bp === 'wide' ? 56 : bp === 'desktop' ? 40 : bp === 'tablet' ? 32 : 16;
}

/**
 * Scrolling page for redesigned web screens: a centred column up to 1280 px with responsive gutters,
 * on a faintly layered background (a warm wash at the top that fades into the page colour). Content
 * is never padded for a floating bar, because the shell's navigation sits beside the page.
 */
export function WebPage({ children, maxWidth = CONTENT_MAX, contentStyle }: { children: ReactNode; maxWidth?: number; contentStyle?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const gutter = useGutter();
  return (
    <ScrollView
      style={[styles.fill, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View pointerEvents="none" style={[styles.wash, { backgroundColor: withAlpha(colors.accent, 0.09) }]} />
      <View style={[styles.column, { maxWidth, paddingHorizontal: gutter }, contentStyle]}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', paddingTop: 28, paddingBottom: 72 },
  column: { width: '100%', gap: 48 },
  wash: { position: 'absolute', top: -260, left: '10%', right: '10%', height: 420, borderRadius: 400, filter: 'blur(90px)' as never },
});
