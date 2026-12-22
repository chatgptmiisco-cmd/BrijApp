/**
 * Names of the devotional artwork slots the screens can show. Pure (no image imports) so it can be tested.
 * The full specification of every slot is in docs/design/asset-manifest.json; a test keeps the lists identical.
 */
export const ARTWORK_KEYS = [
  'heroRadhaKrishna',
  'homeHero',
  'exploreHero',
  'exploreHeader',
  'featuredRoute',
  'place.banke-bihari',
  'place.kusum-sarovar',
  'passportCover',
  'shravanCover',
  'parivarHero',
  'sevaHero',
  'yatraBanner',
  'onboardingLandscape',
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
  'stamp.banke-bihari',
  'stamp.daan-ghati',
  'stamp.krishna-janmabhoomi',
  'stamp.mansi-ganga',
  'stamp.default',
  'icon.peacock-feather',
  'icon.flute',
  'icon.lotus',
  'icon.tulsi',
  'icon.mala',
  'icon.temple-arch',
  'icon.hills',
  'deco.greeting',
  'icon.lotus-pink',
  'deco.brij-silhouette',
  'deco.floral-border',
  'deco.lotus-divider',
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

const STAMPS: Readonly<Record<string, ArtworkKey>> = {
  'mansi-ganga': 'stamp.mansi-ganga',
  'dan-ghati': 'stamp.daan-ghati',
  'banke-bihari': 'stamp.banke-bihari',
  janmabhoomi: 'stamp.krishna-janmabhoomi',
};

/** The stamp artwork for a place id such as `sample-place-banke-bihari`, or null when that place has no stamp of its own yet. */
export function stampArtworkKey(placeId: string): ArtworkKey | null {
  return STAMPS[placeId.replace(/^sample-place-/, '')] ?? null;
}

/** The photograph slot for a place id such as `sample-place-banke-bihari`, or null when no photograph has been supplied. */
export function placeArtworkKey(placeId: string): ArtworkKey | null {
  const key = `place.${placeId.replace(/^sample-place-/, '')}`;
  return isKey(key) ? key : null;
}
