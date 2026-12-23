import type { Locale } from '@mera-braj/i18n';
import type { GuideTour, GuideTourCopy } from './guide-types';
import { ALL_TOURS } from './tours';

/**
 * The one list of tours. A new module adds its tour by writing a `GuideTour` file under `tours/` and listing it in `tours/index.ts`;
 * no other onboarding code needs to change.
 */
export function allTours(): readonly GuideTour[] {
  return [...ALL_TOURS].sort((a, b) => a.order - b.order);
}

export function getTour(id: string): GuideTour | undefined {
  return ALL_TOURS.find((t) => t.id === id);
}

/** A tour's wording in a language; falls back to English so a person never sees an empty card. */
export function tourCopy(tour: GuideTour, lang: Locale): GuideTourCopy {
  return tour.copy[lang] ?? tour.copy.en;
}
