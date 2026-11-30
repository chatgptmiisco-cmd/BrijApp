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
