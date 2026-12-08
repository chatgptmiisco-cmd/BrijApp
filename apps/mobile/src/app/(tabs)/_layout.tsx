import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useIdentityStore } from '@/stores/identity-store';
import { CustomTabBar } from '@/components/CustomTabBar';

/** Five tabs with a custom animated bar. Order matters: Yatra is the raised centre tab. */
export default function TabsLayout() {
  // No guest mode: the app's screens need a signed-in account.
  const hydrated = useIdentityStore((s) => s.hydrated);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  if (hydrated && !signedIn) return <Redirect href="/login" />;
  return (
    <>
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false, animation: 'fade' }}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="yatra" />
      <Tabs.Screen name="parivar" />
      <Tabs.Screen name="profile" />
    </Tabs>
    </>
  );
}
