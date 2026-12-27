import { BhaktiGalleryScreen } from '@/features/bhakti/BhaktiGalleryScreen';
import { BhaktiWebFrame } from '@/features/bhakti/BhaktiWebFrame';
import { BhaktiWebLibrary } from '@/features/bhakti/BhaktiWebLibrary';
import { useBreakpoint } from '@/web/ui/breakpoints';

/** Library: a card grid with filters and the player beside it from tablet width; the phone library below that. */
export default function BhaktiGalleryWeb() {
  const { isMobile } = useBreakpoint();
  if (!isMobile) return <BhaktiWebLibrary />;
  return (
    <BhaktiWebFrame>
      <BhaktiGalleryScreen />
    </BhaktiWebFrame>
  );
}
