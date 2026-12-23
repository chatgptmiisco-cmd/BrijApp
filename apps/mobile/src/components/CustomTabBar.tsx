import { LinearGradient } from 'expo-linear-gradient';
import { BottomTabBarHeightCallbackContext } from 'expo-router/js-tabs';
import { Compass, Footprints, House, UserRound, Users, type LucideIcon } from 'lucide-react-native';
import { useContext } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { mix } from '@mera-braj/design-tokens';
import { ActivityDock } from '@/components/ActivityDock';
import { haptic } from '@/core/haptics';
import { TourTarget } from '@/features/guide/TourTarget';
import { useTheme } from '@/theme/ThemeProvider';

type TabName = 'home' | 'explore' | 'yatra' | 'parivar' | 'profile';

const ICONS: Record<TabName, LucideIcon> = {
  home: House,
  explore: Compass,
  yatra: Footprints,
  parivar: Users,
  profile: UserRound,
};

const PILL_HEIGHT = 58;
const ITEM = 46;
const CENTER = 64;
const CENTER_RING = 4;

function isTabName(name: string): name is TabName {
  return name in ICONS;
}

/**
 * Icon-only floating navigation ("three floating pieces"): two small pills either side of a big
 * round Yatra button. There are no visible names, so every tab keeps a spoken name
 * (`accessibilityLabel`, translated) and `accessibilityState.selected`; the active tab is also shown
 * by a blush circle and a heavier icon, never colour alone. Safe-area aware, haptic on change.
 * It is a normal navigator tab bar, so tab state (and any active journey or audio) survives changes.
 */
export interface CustomTabBarProps {
  readonly state: { readonly index: number; readonly routes: readonly { readonly key: string; readonly name: string }[] };
  /** A tab was pressed. The layout decides how to switch (and may veto it); `focused` says it was already the current tab. */
  readonly onTabPress: (route: { key: string; name: string }, focused: boolean) => void;
  readonly onTabLongPress?: (route: { key: string; name: string }) => void;
}

export function CustomTabBar({ state, onTabPress, onTabLongPress }: CustomTabBarProps) {
  const { colors, theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);

  const blush = mix(colors.primarySoft, '#F6C6C0', 0.3);

  const renderTab = (index: number) => {
    const route = state.routes[index];
    if (!route || !isTabName(route.name)) return null;
    const focused = state.index === index;
    const label = t(`nav.${route.name}`);
    const Icon = ICONS[route.name];
    const isCenter = route.name === 'yatra';

    const onPress = () => {
      if (!focused) haptic.selection();
      onTabPress(route, focused);
    };
    const onLongPress = () => onTabLongPress?.(route);

    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: focused }}
        hitSlop={isCenter ? 0 : 4}
        style={isCenter ? styles.centerHit : [styles.item, focused && { backgroundColor: blush }]}
      >
        {isCenter ? (
          <LinearGradient
            colors={theme.gradients.primary}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.center,
              { borderColor: focused ? colors.primarySoft : colors.background, shadowColor: colors.primary },
            ]}
          >
            <Icon size={27} color={colors.onPrimary} strokeWidth={2.2} />
          </LinearGradient>
        ) : (
          <Icon
            size={24}
            color={focused ? colors.primary : colors.textSecondary}
            strokeWidth={focused ? 2.2 : 1.9}
          />
        )}
      </Pressable>
    );
  };

  const pill = [styles.pill, { backgroundColor: colors.tabBar, borderColor: colors.separator, shadowColor: colors.text }];

  return (
    <View style={styles.root} onLayout={(e) => reportHeight?.(e.nativeEvent.layout.height)}>
      <ActivityDock />
      <View
        accessibilityRole="tablist"
        style={[styles.row, { paddingBottom: Math.max(insets.bottom, 10) }]}
      >
        <View style={pill}>
          {renderTab(0)}
          {renderTab(1)}
        </View>
        {renderTab(2)}
        <View style={pill}>
          {renderTab(3)}
          {renderTab(4)}
        </View>
      </View>
      <TourTarget id="tabs.bar" pointerEvents="none" style={[styles.barTarget, { bottom: Math.max(insets.bottom, 10) - 6, height: PILL_HEIGHT + 12 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Overlay: the bar floats over the screen with nothing behind it; screens pad their end by its height.
  root: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'transparent' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  // Invisible marker the guide uses to point at the whole bar; it takes no touches.
  barTarget: { position: 'absolute', left: 6, right: 6 },
  pill: {
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  item: {
    width: ITEM,
    height: ITEM,
    borderRadius: ITEM / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerHit: { marginTop: -10 },
  center: {
    width: CENTER,
    height: CENTER,
    borderRadius: CENTER / 2,
    borderWidth: CENTER_RING,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.4,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
