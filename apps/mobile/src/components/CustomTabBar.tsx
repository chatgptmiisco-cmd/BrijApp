import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Compass, Footprints, House, UserRound, Users, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { ActivityDock } from '@/components/ActivityDock';
import { AppText } from '@/components/AppText';
import { haptic } from '@/core/haptics';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

type TabName = 'home' | 'explore' | 'yatra' | 'parivar' | 'profile';

const ICONS: Record<TabName, LucideIcon> = {
  home: House,
  explore: Compass,
  yatra: Footprints,
  parivar: Users,
  profile: UserRound,
};

const BAR_HEIGHT = 64;
const PILL_WIDTH = 56;
const PILL_HEIGHT = 32;
const CENTER_SIZE = 58;

function isTabName(name: string): name is TabName {
  return name in ICONS;
}

/**
 * Premium custom bottom navigation: an animated pill follows the active tab, and the Yatra tab —
 * the app's core action — is a raised circular button. Active state is conveyed by the pill, a
 * bolder label and `accessibilityState`, never by colour alone. Keeps tab state (and therefore
 * any active journey/audio) alive across tab changes because it is a normal navigator tab bar.
 */
export function CustomTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { reduced, spring } = useMotion();
  const [itemWidth, setItemWidth] = useState(0);

  const activeName = state.routes[state.index]?.name ?? 'home';
  const activeIsCenter = activeName === 'yatra';

  const pillStyle = useAnimatedStyle(() => ({
    opacity: withTiming(activeIsCenter ? 0 : 1, { duration: reduced ? 0 : 150 }),
    transform: [
      {
        translateX: reduced
          ? state.index * itemWidth + (itemWidth - PILL_WIDTH) / 2
          : withSpring(state.index * itemWidth + (itemWidth - PILL_WIDTH) / 2, spring),
      },
    ],
  }));

  const onLayout = (e: LayoutChangeEvent) =>
    setItemWidth(e.nativeEvent.layout.width / state.routes.length);

  return (
    <View style={{ backgroundColor: colors.tabBar }}>
      <ActivityDock />
      <View
        onLayout={onLayout}
        accessibilityRole="tablist"
        style={[
          styles.bar,
          {
            backgroundColor: colors.tabBar,
            borderTopColor: colors.border,
            paddingBottom: insets.bottom,
            height: BAR_HEIGHT + insets.bottom,
          },
        ]}
      >
        {itemWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.pill, { backgroundColor: colors.surface }, pillStyle]}
          />
        ) : null}

        {state.routes.map((route, index) => {
          if (!isTabName(route.name)) return null;
          const focused = state.index === index;
          const label = t(`nav.${route.name}`);
          const Icon = ICONS[route.name];
          const isCenter = route.name === 'yatra';

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              haptic.selection();
              navigateToTab(route.key);
            }
          };
          const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              style={styles.item}
            >
              {isCenter ? (
                <LinearGradient
                  colors={theme.gradients.primary}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.center, { borderColor: colors.tabBar }]}
                >
                  <Icon size={26} color={colors.onPrimary} strokeWidth={2.2} />
                </LinearGradient>
              ) : (
                <View style={styles.iconWrap}>
                  <Icon
                    size={24}
                    color={focused ? colors.primary : colors.textSecondary}
                    strokeWidth={focused ? 2.4 : 1.9}
                  />
                </View>
              )}
              <AppText
                variant="caption"
                weight={focused ? 'semibold' : 'regular'}
                color={focused ? 'primary' : 'textSecondary'}
                numberOfLines={1}
                maxFontSizeMultiplier={1.25}
                style={isCenter ? styles.centerLabel : undefined}
              >
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    alignItems: 'flex-start',
    paddingTop: spacing.sm,
  },
  pill: {
    position: 'absolute',
    top: spacing.sm,
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: radius.pill,
  },
  item: { flex: 1, alignItems: 'center', minHeight: 48, gap: 2 },
  iconWrap: { height: PILL_HEIGHT, justifyContent: 'center' },
  center: {
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: CENTER_SIZE / 2,
    marginTop: -26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
  },
  centerLabel: { marginTop: -2 },
});
