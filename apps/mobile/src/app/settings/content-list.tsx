import { Redirect } from 'expo-router';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ContentListScreen } from '@/features/content/ContentManager';

/** The content manager is a development tool: production builds redirect away, no publishing from the client. */
export default function Screen() {
  if (!previewFeaturesEnabled()) return <Redirect href="/home" />;
  return <ContentListScreen />;
}
