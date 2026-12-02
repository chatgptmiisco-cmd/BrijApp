import { Stack, usePathname } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { usePlaybackStore } from '@/features/shravan/playback-store';
import { MiniPlayerBar } from '@/features/shravan/ShravanScreens';

/**
 * Shravan stack with the mini player under every screen while a story plays, except on that story's own
 * screen (it already shows the controls, so a second copy would be redundant).
 */
export default function ShravanLayout() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const playingId = usePlaybackStore((s) => s.current?.storyId);
  // Production has no Shravan content yet: keep the plain "not available" screen.
  if (!previewFeaturesEnabled()) return <ModuleScreen module="shravan" back />;
  const onOwnStory = playingId !== undefined && pathname === `/shravan/${playingId}`;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }} />
      </View>
      {onOwnStory ? null : (
        <View style={{ paddingBottom: insets.bottom + 8, paddingHorizontal: 12 }}>
          <MiniPlayerBar />
        </View>
      )}
    </View>
  );
}
