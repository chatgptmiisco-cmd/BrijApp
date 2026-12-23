import { Redirect } from 'expo-router';
import { BottomTabBarHeightCallbackContext, BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { TopTabs } from 'expo-router/js-top-tabs';
import { useState } from 'react';
import { useIdentityStore } from '@/stores/identity-store';
import { CustomTabBar } from '@/components/CustomTabBar';

/**
 * Five tabs with a custom animated bar. Order matters: Yatra is the raised centre tab.
 *
 * The pages sit side by side in a pager, so a sideways swipe drags the current page and the next one together (like Instagram) and
 * settles on whichever the finger leaves nearer. The navigator is the pager flavour of the same tab navigator, with the bar drawn
 * at the bottom by `CustomTabBar`; screens still read the bar height from the bottom-tab context to keep their content clear of it.
 */
export default function TabsLayout() {
  // No guest mode: the app's screens need a signed-in account.
  const hydrated = useIdentityStore((s) => s.hydrated);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  const [barHeight, setBarHeight] = useState(0);
  if (hydrated && !signedIn) return <Redirect href="/login" />;
  return (
    <BottomTabBarHeightCallbackContext.Provider value={setBarHeight}>
      <BottomTabBarHeightContext.Provider value={barHeight}>
        <TopTabs
          tabBarPosition="bottom"
          tabBar={({ state, emitter, navigateToTab }) => (
            <CustomTabBar
              state={state}
              onTabPress={(route, focused) => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              onTabLongPress={(route) => emitter.emit({ type: 'tabLongPress', target: route.key })}
            />
          )}
          screenOptions={{ swipeEnabled: true, lazy: true, lazyPreloadDistance: 1, animationEnabled: true }}
        >
          <TopTabs.Screen name="home" />
          <TopTabs.Screen name="explore" />
          <TopTabs.Screen name="yatra" />
          <TopTabs.Screen name="parivar" />
          <TopTabs.Screen name="profile" />
        </TopTabs>
      </BottomTabBarHeightContext.Provider>
    </BottomTabBarHeightCallbackContext.Provider>
  );
}
