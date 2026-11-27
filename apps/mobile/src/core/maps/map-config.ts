/**
 * The ONE place that knows which map provider and style the app uses. Screens never hardcode a
 * URL, so the provider can be replaced (or a self-hosted style used) without touching tracking.
 *
 * Provider: OpenFreeMap (OpenStreetMap data), no API key. It has NO uptime guarantee, so every map
 * surface must keep working when it is unreachable (see JourneyMap's route-only fallback).
 * Terms: https://openfreemap.org/tos/ (re-check before enabling anything beyond normal viewing).
 */
export interface MapProviderConfig {
  readonly id: string;
  /** Style URL per appearance. The light style is used for every light theme. */
  readonly styles: { readonly light: string; readonly dark: string };
  /** Text that must stay visible on every map (OSM licence + tile provider). */
  readonly attribution: string;
  readonly minZoom: number;
  readonly maxZoom: number;
  /** Sent with tile requests so the provider can identify the app (ToS asks for a unique name). */
  readonly userAgent: string;
  /**
   * Offline basemap downloads. FALSE on purpose: the ToS caps a download (3,000 tiles / 50 MB / 4
   * parallel requests) and the native OfflineManager cannot be shown to enforce those limits, so
   * downloading is not offered. See docs/OFFLINE_MAP_POLICY.md.
   */
  readonly offlineDownloads: false;
}

export const MAP_PROVIDER: MapProviderConfig = {
  id: 'openfreemap',
  styles: {
    light: 'https://tiles.openfreemap.org/styles/liberty',
    // OpenFreeMap publishes no dark style; the light one is used until a licensed dark style is chosen.
    dark: 'https://tiles.openfreemap.org/styles/liberty',
  },
  attribution: '© OpenStreetMap contributors · OpenFreeMap',
  minZoom: 2,
  maxZoom: 19,
  userAgent: 'MeraBrij/1 (com.merabrij.app)',
  offlineDownloads: false,
};

/** Where the map opens when there is no location and no route: the Brij region (Govardhan area). */
export const BRAJ_FALLBACK_CENTER: readonly [number, number] = [77.4616, 27.4967]; // [lon, lat]
export const BRAJ_FALLBACK_ZOOM = 9;
