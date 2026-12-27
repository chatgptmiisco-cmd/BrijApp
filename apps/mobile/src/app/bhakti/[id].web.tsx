import { BhaktiDetailScreen } from '@/features/bhakti/BhaktiDetailScreen';
import { BhaktiWebFrame } from '@/features/bhakti/BhaktiWebFrame';

export default function BhaktiDetailWeb() {
  return (
    <BhaktiWebFrame maxWidth={860}>
      <BhaktiDetailScreen />
    </BhaktiWebFrame>
  );
}
