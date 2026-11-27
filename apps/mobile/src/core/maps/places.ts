import { isValidLngLat } from './route-geometry.ts';

/**
 * Contract for application-owned sacred-place markers. Presentation only: being near a marker is
 * NOT proof of entering a temple or of darshan (Passport decides that separately).
 *
 * There is no reviewed place catalogue in the app yet, so `getApprovedPlaces()` returns an empty list.
 * Nothing here invents places, coordinates or verification status. Markers appear only after a place
 * is published AND has review metadata.
 */
export type PlaceStatus = 'draft' | 'in_review' | 'published' | 'retired';

export interface SacredPlace {
  readonly id: string;
  readonly latitude: number;
  readonly longitude: number;
  /** Display name per app language (hi, en, hinglish, gu). Missing languages fall back to English. */
  readonly names: Readonly<Partial<Record<'hi' | 'en' | 'hinglish' | 'gu', string>>>;
  readonly category: 'temple' | 'kund' | 'ghat' | 'parikrama_point' | 'other';
  readonly status: PlaceStatus;
  /** Who reviewed the coordinates and name, and when. Required before a marker is shown. */
  readonly review: { readonly reviewedBy: string; readonly reviewedAt: string } | null;
  readonly storyId?: string;
  readonly passportCollectionId?: string;
}

export function isShowable(place: SacredPlace): boolean {
  return (
    place.status === 'published' &&
    place.review !== null &&
    isValidLngLat(place.longitude, place.latitude)
  );
}

export function placeName(place: SacredPlace, language: string): string {
  return place.names[language as keyof SacredPlace['names']] ?? place.names.en ?? '';
}

/** One GeoJSON source for all markers (never one React view per place). Coordinates are [lon, lat]. */
export function placesToGeoJSON(places: readonly SacredPlace[], language: string): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: places.filter(isShowable).map((p) => ({
      type: 'Feature',
      id: p.id,
      properties: { id: p.id, name: placeName(p, language), category: p.category },
      geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
    })),
  };
}

/** The reviewed catalogue. Empty until content review delivers approved places (see KNOWN_LIMITATIONS). */
export function getApprovedPlaces(): readonly SacredPlace[] {
  return [];
}
