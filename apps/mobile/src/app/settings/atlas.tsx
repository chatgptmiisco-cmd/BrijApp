import { Redirect } from 'expo-router';
import { AtlasScreen } from '@/features/atlas/AtlasScreen';
import { atlasEnabled } from '@/features/atlas/atlas-data';

/** Development and preview builds only: production redirects away even if the URL is opened directly. */
export default function Atlas() {
  if (!atlasEnabled()) return <Redirect href="/home" />;
  return <AtlasScreen />;
}
