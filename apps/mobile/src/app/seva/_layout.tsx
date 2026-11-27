import { Stack } from 'expo-router';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ModuleScreen } from '@/features/modules/ModuleScreen';

/** Seva stack. Production has no Seva content or verified partners yet, so it keeps the plain "not available" screen. */
export default function SevaLayout() {
  if (!previewFeaturesEnabled()) return <ModuleScreen module="seva" back />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
