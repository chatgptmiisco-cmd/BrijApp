import { Tabs } from 'expo-router/js-tabs';
import { CustomTabBar } from '@/components/CustomTabBar';

/** Five tabs with a custom animated bar. Order matters: Yatra is the raised centre tab. */
export default function TabsLayout() {
  return (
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
  );
}
