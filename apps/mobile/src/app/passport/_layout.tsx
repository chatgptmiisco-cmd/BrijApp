import { Stack } from 'expo-router';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ModuleScreen } from '@/features/modules/ModuleScreen';

/** Passport stack. Production has no Passport content yet, so it keeps the plain "not available" screen. */
export default function PassportLayout() {
  if (!previewFeaturesEnabled()) return <ModuleScreen module="passport" back />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
