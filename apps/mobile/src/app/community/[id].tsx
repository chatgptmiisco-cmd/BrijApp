import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { CommunityDetailsScreen } from '@/features/parivar/ParivarScreens';

export default function Screen() {
  // Preview features exist in development and preview builds only; production keeps the plain "not available" screen.
  if (!previewFeaturesEnabled()) return <ModuleScreen module="parivar" back />;
  return <CommunityDetailsScreen />;
}
