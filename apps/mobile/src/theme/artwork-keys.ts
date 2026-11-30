/**
 * Names of the devotional artwork slots the screens can show. Pure (no image imports) so it can be tested.
 * The full specification of every slot (file, path, size, focal point, text-safe area) is in
 * docs/design/asset-manifest.json; a test keeps the two lists identical.
 */
export const ARTWORK_KEYS = [
  'heroRadhaKrishna',
  'passportCover',
  'shravanCover',
  'parivarHero',
  'sevaHero',
  'exploreHero',
  'region.vrindavan',
  'region.govardhan',
  'region.mathura',
  'region.barsana',
  'region.nandgaon',
  'story.giriraj',
  'story.mansi-ganga',
  'story.radha-kund',
  'story.parikrama',
  'tile.journey',
  'tile.sankalp',
  'tile.shravan',
  'tile.passport',
  'tile.parivar',
  'tile.seva',
  'stamp.default',
  'decor.greeting',
] as const;

export type ArtworkKey = (typeof ARTWORK_KEYS)[number];

const isKey = (key: string): key is ArtworkKey => (ARTWORK_KEYS as readonly string[]).includes(key);

/** The artwork slot for a region name ("Vrindavan", "govardhan " ...), or null for an unknown region. */
export function regionArtworkKey(region: string): ArtworkKey | null {
  const key = `region.${region.trim().toLowerCase()}`;
  return isKey(key) ? key : null;
}

/** The artwork slot for a story id such as `sample-giriraj` (slot `story.giriraj`), or null. */
export function storyArtworkKey(storyId: string): ArtworkKey | null {
  const key = `story.${storyId.replace(/^sample-/, '')}`;
  return isKey(key) ? key : null;
}

export function tileArtworkKey(module: string): ArtworkKey | null {
  const key = `tile.${module}`;
  return isKey(key) ? key : null;
}
