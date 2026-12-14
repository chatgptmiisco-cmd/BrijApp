import { Redirect } from 'expo-router';
import { AtlasScreen } from '@/features/atlas/AtlasScreen';
import { atlasEnabled } from '@/features/atlas/atlas-data';

/** Braj Atlas: famous places of Braj, as a list or on the map. */
export default function Atlas() {
  if (!atlasEnabled()) return <Redirect href="/home" />;
  return <AtlasScreen />;
}
