import { type ImageSource } from 'expo-image';
import { type BrijTown } from '@/core/presence/braj-towns';
import { WEB_ART } from './artwork.generated';

/**
 * Premium web artwork: files delivered under assets/web (see docs/WEB_ARTWORK_MANIFEST.md) and registered by
 * `npm run artwork:sync-web`. Every lookup returns null until its file exists, so each screen keeps its current
 * artwork (vector scenes, existing paintings) with no placeholder. Used only by the browser screens.
 */
export function webArt(name: string): ImageSource | null {
  return WEB_ART[name] ?? null;
}

/** First delivered file among several accepted names (for example alternative hero subjects). */
export function webArtAny(names: readonly string[]): ImageSource | null {
  for (const n of names) {
    const found = webArt(n);
    if (found) return found;
  }
  return null;
}

export function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Authentic photograph of a Braj town: `town-<id>`. */
export function townPhoto(town: BrijTown): ImageSource | null {
  return webArt(`town-${slug(town.id)}`);
}

/** High-resolution story illustration: `story-<content id>`; the app's sample ids drop their `sample-` prefix. */
export function storyIllustration(storyId: string): ImageSource | null {
  return webArt(`story-${storyId.replace(/^sample-/, '')}`);
}

export const HERO_NAMES = {
  home: ['hero-home-radha-krishna', 'hero-home-yamuna-dawn', 'hero-home-braj-dusk'],
  yatra: ['hero-yatra-govardhan-parikrama'],
  shravan: ['hero-shravan-listening-room'],
} as const;
