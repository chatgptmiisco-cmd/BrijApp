import { haversineMeters, isValidLatLng } from '@mera-braj/tracking-core';
import { BRIJ_TOWNS } from './braj-towns.ts';

/**
 * The towns the app can recognise from a location, so it can suggest places for the town the person
 * is in. Derived from the Brij towns list: only towns with a confident centre are included.
 * `id` is the town's id (it matches the `region` field of places in the content library, ignoring case).
 *
 * !! The centres and radii are APPROXIMATE, written by the developer from general knowledge. They are
 * NOT surveyed boundaries and have not been checked on site. They are only used to choose which
 * town's suggestions to show, never to prove that someone visited a place (Passport does that).
 * Where two areas overlap (for example Govardhan and Radha Kund) the nearer centre wins.
 */
export interface Region {
  readonly id: string;
  readonly latitude: number;
  readonly longitude: number;
  /** A fix within this distance of the centre counts as "in this town". */
  readonly radiusM: number;
}

export const REGIONS: readonly Region[] = BRIJ_TOWNS.flatMap((town) =>
  town.centre
    ? [{ id: town.id, latitude: town.centre.latitude, longitude: town.centre.longitude, radiusM: town.centre.radiusM }]
    : [],
);

/** The nearest town whose area contains this point, or null when the person is outside all of them. */
export function regionAt(latitude: number, longitude: number, regions: readonly Region[] = REGIONS): string | null {
  const here = { latitude, longitude };
  if (!isValidLatLng(here)) return null;
  let best: { id: string; distance: number } | null = null;
  for (const region of regions) {
    const distance = haversineMeters(here, region);
    if (distance <= region.radiusM && (!best || distance < best.distance)) {
      best = { id: region.id, distance };
    }
  }
  return best ? best.id : null;
}

/** Same name test the content library uses: ignores case and surrounding spaces. */
export function sameRegion(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
