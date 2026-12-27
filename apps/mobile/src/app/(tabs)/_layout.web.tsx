import { Redirect, Slot } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useIdentityStore } from '@/stores/identity-store';

/**
 * Browser version of the tab group. There is no pager and no floating tab bar: navigation lives in the
 * web shell (sidebar / bottom bar), which sits beside the content rather than over it. Screens read a tab
 * bar height of 0, so their content is never padded for an overlay that does not exist.
 */
export default function TabsLayout() {
  const hydrated = useIdentityStore((s) => s.hydrated);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  if (hydrated && !signedIn) return <Redirect href="/login" />;
  return (
    <BottomTabBarHeightContext.Provider value={0}>
      <Slot />
    </BottomTabBarHeightContext.Provider>
  );
}
