import { Redirect } from 'expo-router';
import { AtlasScreen } from '@/features/atlas/AtlasScreen';
import { atlasEnabled } from '@/features/atlas/atlas-data';
import { AtlasWebScreen } from '@/features/atlas/AtlasWebScreen';
import { useBreakpoint } from '@/web/ui/breakpoints';

/** Braj Atlas on the web: the map-and-list workspace from tablet width up, the phone screen below it. Same gate as the native route. */
export default function AtlasWeb() {
  const { isMobile } = useBreakpoint();
  if (!atlasEnabled()) return <Redirect href="/home" />;
  return isMobile ? <AtlasScreen /> : <AtlasWebScreen />;
}
