import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { Children, isValidElement, useContext, type ReactNode } from 'react';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import {
  KeyboardAvoidingView,
  Platform,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  RefreshControl,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import { screenPadding, spacing } from '@mera-braj/design-tokens';
import { AppHeader, LargeTitle } from '@/components/AppHeader';
import { PageHeader } from '@/components/PageHeader';
import { OfflineBanner } from '@/components/OfflineBanner';
import { useColumnStyle } from '@/theme/layout';
import { useTheme } from '@/theme/ThemeProvider';

/** A page header that shrinks to a one-line title as the content scrolls under it. */
export interface CollapsingHeader {
  expanded: number;
  collapsed: number;
  /** `progress` runs 0 (fully open) to 1 (collapsed), for cross-fading the two states. */
  render: (progress: SharedValue<number>) => ReactNode;
}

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
  /** Pin the first child (a custom page header) to the top while the content scrolls. */
  stickyFirst?: boolean;
  /** Overlay header that collapses on scroll (the content gets matching top padding). */
  collapsing?: CollapsingHeader;
  /** Called when the reader scrolls near the end of the content (for lists that load in pages). Give it only while more is available. */
  onEndReached?: () => void;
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
  stickyFirst = false,
  collapsing,
  onEndReached,
}: AppScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // On an iPad the content sits in a centred column; the background still fills the whole screen.
  const column = useColumnStyle();
  // Inside the tabs the floating bar overlays the screen, so the end of the content clears it.
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const padding = padded ? styles.padded : undefined;
  // A scrolling screen lets its content run to the bottom of the display and pads the end
  // by the system-bar height, instead of clipping the list above an empty strip.
  const bottomInScroll = scroll && edges.includes('bottom');
  const safeEdges = bottomInScroll ? edges.filter((e) => e !== 'bottom') : edges;
  const extra: ViewStyle = {
    ...(gap !== undefined ? { gap } : null),
    ...(bottomInScroll ? { paddingBottom: (padded ? spacing.xxl : 0) + insets.bottom } : null),
    ...(tabBarHeight > 0 ? { paddingBottom: (padded ? spacing.md : 0) + tabBarHeight } : null),
  };

  // A page header (AppHeader / LargeTitle) that leads a scrolling screen stays pinned to the top.
  const items = Children.toArray(children);
  const first = items[0];
  const stickyHeader =
    scroll &&
    isValidElement(first) &&
    (stickyFirst || first.type === AppHeader || first.type === LargeTitle || first.type === PageHeader);
  const side = padded ? screenPadding : 0;
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const nearEnd = onEndReached
    ? (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
        if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 320) onEndReached();
      }
    : undefined;
  const range = collapsing ? Math.max(1, collapsing.expanded - collapsing.collapsed) : 1;
  const progressValue = useDerivedValue(() =>
    interpolate(scrollY.value, [0, range], [0, 1], Extrapolation.CLAMP),
  );
  // A soft shadow edge fades in once the header has collapsed, so content slides under it cleanly.
  const edgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progressValue.value, [0.7, 1], [0, 1], Extrapolation.CLAMP),
  }));
  const headerStyle = useAnimatedStyle(() => ({
    height: collapsing
      ? interpolate(scrollY.value, [0, range], [collapsing.expanded, collapsing.collapsed], Extrapolation.CLAMP)
      : 0,
  }));

  return (
    <SafeAreaView edges={safeEdges} style={[styles.fill, { backgroundColor: colors.background }]}>
      {showOfflineBanner && <OfflineBanner />}
      {/* Android draws edge to edge, so the window does not shrink for the keyboard: pad for it here.
          iOS scroll screens adjust their own insets (automaticallyAdjustKeyboardInsets). */}
      <KeyboardAvoidingView
        style={styles.fill}
        behavior="padding"
        enabled={Platform.OS === 'android' || !scroll}
      >
      {scroll ? (
        <View style={styles.fill}>
        <Animated.ScrollView
          style={styles.fill}
          onScroll={collapsing ? onScroll : nearEnd}
          scrollEventThrottle={16}
          contentContainerStyle={[
            padding,
            stickyHeader ? styles.noTop : null,
            collapsing ? { paddingTop: collapsing.expanded } : null,
            extra,
            contentStyle,
            column,
          ]}
          stickyHeaderIndices={stickyHeader ? [0] : undefined}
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
          {stickyHeader ? (
            <View
              style={{
                backgroundColor: colors.background,
                marginHorizontal: -side,
                paddingHorizontal: side,
                paddingTop: padded ? spacing.sm : 0,
              }}
            >
              {first}
            </View>
          ) : null}
          {stickyHeader ? items.slice(1) : children}
        </Animated.ScrollView>
        {collapsing ? (
          <Animated.View
            style={[styles.collapsing, { backgroundColor: colors.background }, headerStyle]}
          >
            {collapsing.render(progressValue)}
            <Animated.View
              pointerEvents="none"
              style={[styles.edge, { backgroundColor: colors.separator }, edgeStyle]}
            />
          </Animated.View>
        ) : null}
        </View>
      ) : (
        <View style={[styles.fill, padding, gap !== undefined ? { gap } : null, contentStyle, column]}>{children}</View>
      )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  noTop: { paddingTop: 0 },
  collapsing: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', zIndex: 2 },
  padded: { paddingHorizontal: screenPadding, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
});
