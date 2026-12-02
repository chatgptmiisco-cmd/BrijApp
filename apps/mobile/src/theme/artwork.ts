import { Image } from 'react-native';
import { type ImageSource } from 'expo-image';
import { ARTWORK } from './artwork.generated';
import { type ArtworkKey } from './artwork-keys';

/**
 * The image for an artwork slot, or null when no file has been supplied (screens then draw the vector
 * fallback). Which files exist is decided by `npm run artwork:sync`, which reads
 * docs/design/asset-manifest.json; add a file at the path listed there and run that command.
 */
export function artwork(key: ArtworkKey | null): ImageSource | null {
  return key === null ? null : ARTWORK[key];
}

/** Width / height of a bundled image, so a slot can be laid out at its real proportions. Falls back to 4:3. */
export function artworkAspect(source: ImageSource | null): number {
  if (typeof source !== 'number') return 4 / 3;
  const meta = Image.resolveAssetSource(source);
  const w = meta?.width ?? 0;
  const h = meta?.height ?? 0;
  return w > 0 && h > 0 ? w / h : 4 / 3;
}
