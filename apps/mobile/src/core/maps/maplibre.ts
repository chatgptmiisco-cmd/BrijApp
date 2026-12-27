/**
 * Guarded access to the MapLibre native module. A development build made before MapLibre was added
 * does not contain it; `require` then throws, and the app shows the route-only view instead of
 * crashing (same approach as core/native/optional-modules.ts).
 */
/* eslint-disable @typescript-eslint/no-require-imports */
type MapLibre = typeof import('@maplibre/maplibre-react-native');

let cached: MapLibre | null | undefined;

export function getMapLibre(): MapLibre | null {
  if (cached !== undefined) return cached;
  try {
    cached = require('@maplibre/maplibre-react-native') as MapLibre;
  } catch (e) {
    console.warn('[maplibre] not available in this build', e);
    cached = null;
  }
  return cached;
}

let identified = false;
/** Identify the app to the tile provider once (the ToS asks for a unique User-Agent). Never throws. */
export function identifyAppToTileProvider(userAgent: string, hostPattern: string): void {
  if (identified) return;
  const ML = getMapLibre();
  if (!ML) return;
  try {
    ML.TransformRequestManager.addHeader({ name: 'User-Agent', value: userAgent, match: hostPattern });
    identified = true;
  } catch {
    // not fatal: tiles still load with the platform default agent
  }
}
