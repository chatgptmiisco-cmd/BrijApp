import { type ReactNode } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import { screenPadding, spacing } from '@mera-braj/design-tokens';
import { OfflineBanner } from '@/components/OfflineBanner';
import { useTheme } from '@/theme/ThemeProvider';

interface AppScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView (default). Use false for screens that manage their own list. */
  scroll?: boolean;
  /** Horizontal + vertical padding around content (default true). */
  padded?: boolean;
  /** Safe-area edges to inset. Tab screens use the default (top only: the tab bar handles bottom). */
  edges?: readonly Edge[];
  /** Pull-to-refresh: provide both to enable. */
  onRefresh?: () => void;
  refreshing?: boolean;
  showOfflineBanner?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Vertical space between the screen's direct children. */
  gap?: number;
}

/** Themed, safe-area-aware screen scaffold with optional pull-to-refresh and offline banner. */
export function AppScreen({
  children,
  scroll = true,
  padded = true,
  edges = ['top'],
  onRefresh,
  refreshing = false,
  showOfflineBanner = true,
  contentStyle,
  gap,
}: AppScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const padding = padded ? styles.padded : undefined;
  // A scrolling screen lets its content run to the bottom of the display and pads the end
  // by the system-bar height, instead of clipping the list above an empty strip.
  const bottomInScroll = scroll && edges.includes('bottom');
  const safeEdges = bottomInScroll ? edges.filter((e) => e !== 'bottom') : edges;
  const extra: ViewStyle = {
    ...(gap !== undefined ? { gap } : null),
    ...(bottomInScroll ? { paddingBottom: (padded ? spacing.xxl : 0) + insets.bottom } : null),
  };

  return (
    <SafeAreaView edges={safeEdges} style={[styles.fill, { backgroundColor: colors.background }]}>
      {showOfflineBanner && <OfflineBanner />}
      {scroll ? (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[padding, extra, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, padding, gap !== undefined ? { gap } : null, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  padded: { paddingHorizontal: screenPadding, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
});
