import { Redirect } from 'expo-router';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ContentHomeWebScreen } from '@/features/content/ContentWebScreens';

/** Developer tool: production builds redirect away (same gate as the native route). */
export default function Screen() {
  if (!previewFeaturesEnabled()) return <Redirect href="/home" />;
  return <ContentHomeWebScreen />;
}
