import type { AtlasBundle, AtlasClaim, AtlasPlace } from './types.ts';

/**
 * Loads the INTERNAL atlas bundle. It is returned only when the build is development or staging;
 * a production build never reads it, and the file itself is git-ignored (it holds permission-pending
 * records). The require is optional: a build without the file shows an empty, explained state.
 */
export function atlasEnabled(): boolean {
  const env = (process.env.EXPO_PUBLIC_APP_ENV ?? '').trim();
  return env === '' || env === 'dev' || env === 'staging';
}

let cached: AtlasBundle | null | undefined;
export function loadAtlas(): AtlasBundle | null {
  if (!atlasEnabled()) return null;
  if (cached !== undefined) return cached;
  try {
    // metro.config.js resolves this to an empty module unless EXPO_PUBLIC_APP_ENV is dev or staging.
    const b = require('./atlas-internal.generated.json') as Partial<AtlasBundle>;
    cached = Array.isArray(b?.places) && b.schema === 2 ? (b as AtlasBundle) : null;
  } catch {
    cached = null;
  }
  return cached;
}

let byIdCache: Map<string, AtlasPlace> | null = null;
export function placeById(id: string): AtlasPlace | undefined {
  const b = loadAtlas();
  if (!b) return undefined;
  byIdCache ??= new Map(b.places.map((p) => [p.id, p]));
  return byIdCache.get(id);
}

let claimCache: Map<string, AtlasClaim> | null = null;
export function claimById(id: string): AtlasClaim | undefined {
  const b = loadAtlas();
  if (!b) return undefined;
  claimCache ??= new Map(b.claims);
  return claimCache.get(id);
}
