import { NowPlayingScreen } from '@/features/bhakti/BhaktiNowPlaying';
import { BhaktiWebFrame } from '@/features/bhakti/BhaktiWebFrame';

export default function BhaktiPlayerWeb() {
  return (
    <BhaktiWebFrame maxWidth={720}>
      <NowPlayingScreen />
    </BhaktiWebFrame>
  );
}
