/**
 * Well-known circumambulation routes (parikrama) of a few towns, shown as the "destination" of the Explore banner.
 * Written by the developer from general knowledge: the length is the commonly quoted figure, NOT a surveyed or
 * checked distance, and no route line or map is attached (recording a walk is done in Yatra).
 */
export interface ParikramaRoute {
  readonly km: number;
  readonly en: string;
  readonly hi: string;
  readonly gu: string;
}

const ROUTES: Readonly<Record<string, ParikramaRoute>> = {
  Govardhan: { km: 21, en: 'Govardhan Parikrama', hi: 'गोवर्धन परिक्रमा', gu: 'ગોવર્ધન પરિક્રમા' },
};

export function routeOfTown(townId: string | null | undefined): ParikramaRoute | undefined {
  return townId ? ROUTES[townId] : undefined;
}

export function routeName(route: ParikramaRoute, language: string): string {
  return language === 'hi' ? route.hi : language === 'gu' ? route.gu : route.en;
}
