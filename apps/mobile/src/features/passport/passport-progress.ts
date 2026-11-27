/**
 * Passport counting rules (pure). Progress counts DISTINCT places, so visiting the same place again
 * never adds a stamp or moves a collection forward. A visit typed in free text (no place linked) is a
 * memory and counts only as a visit, never toward a collection. Nothing here verifies presence.
 */
export interface PlaceRef {
  readonly id: string;
  readonly region: string;
}

export interface VisitRef {
  readonly placeId: string | null;
  readonly visitedOn: string;
}

export interface CollectionProgress {
  readonly region: string;
  readonly total: number;
  readonly visited: number;
  readonly complete: boolean;
  /** 0 to 1 */
  readonly fraction: number;
}

export interface PassportProgress {
  readonly placesVisited: number;
  readonly placesTotal: number;
  readonly collectionsComplete: number;
  readonly totalVisits: number;
  readonly collections: readonly CollectionProgress[];
  /** place id -> date of the earliest visit (the day the stamp was first collected) */
  readonly firstVisit: ReadonlyMap<string, string>;
}

export function computeProgress(places: readonly PlaceRef[], visits: readonly VisitRef[]): PassportProgress {
  const known = new Set(places.map((p) => p.id));
  const firstVisit = new Map<string, string>();
  for (const v of visits) {
    if (v.placeId === null || !known.has(v.placeId)) continue;
    const prev = firstVisit.get(v.placeId);
    if (prev === undefined || v.visitedOn < prev) firstVisit.set(v.placeId, v.visitedOn);
  }

  const byRegion = new Map<string, PlaceRef[]>();
  for (const p of places) byRegion.set(p.region, [...(byRegion.get(p.region) ?? []), p]);

  const collections: CollectionProgress[] = [...byRegion.entries()].map(([region, list]) => {
    const visited = list.filter((p) => firstVisit.has(p.id)).length;
    return { region, total: list.length, visited, complete: list.length > 0 && visited === list.length, fraction: list.length === 0 ? 0 : visited / list.length };
  });

  return {
    placesVisited: firstVisit.size,
    placesTotal: places.length,
    collectionsComplete: collections.filter((c) => c.complete).length,
    totalVisits: visits.length,
    collections,
    firstVisit,
  };
}
