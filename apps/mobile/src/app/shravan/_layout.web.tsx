import { Stack } from 'expo-router';

/**
 * Web: the same Stack, without the phone's floating MiniPlayerBar. The shell's ActivityDock already shows the one
 * now-playing strip (same MiniPlayerBar, same store) under every page, so a second copy here would double it.
 */
export default function ShravanLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
