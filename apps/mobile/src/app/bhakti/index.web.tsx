import { BhaktiGalleryScreen } from '@/features/bhakti/BhaktiGalleryScreen';
import { BhaktiWebFrame } from '@/features/bhakti/BhaktiWebFrame';

export default function BhaktiGalleryWeb() {
  return (
    <BhaktiWebFrame>
      <BhaktiGalleryScreen />
    </BhaktiWebFrame>
  );
}
