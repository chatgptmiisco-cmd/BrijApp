import { Stack } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { MiniPlayerBar } from '@/features/shravan/ShravanScreens';

/** Shravan stack with the mini player under every screen while a story is playing. */
export default function ShravanLayout() {
  const insets = useSafeAreaInsets();
  // Production has no Shravan content yet: keep the plain "not available" screen.
  if (!previewFeaturesEnabled()) return <ModuleScreen module="shravan" back />;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }} />
      </View>
      <View style={{ paddingBottom: insets.bottom + 8, paddingHorizontal: 12 }}>
        <MiniPlayerBar />
      </View>
    </View>
  );
}
