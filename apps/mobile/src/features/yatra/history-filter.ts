/**
 * Filtering the journey history (YAT-07). Pure: it only selects from the saved journeys, never
 * changes them, and the totals are summed from the journeys that are actually shown.
 */
export type SourceFilter = 'all' | 'gps' | 'manual';
export type PeriodFilter = 'all' | 'month' | 'year';

export interface FilterableJourney {
  readonly startedAt: string;
  readonly source: 'gps' | 'manual';
}

export function filterJourneys<T extends FilterableJourney>(
  journeys: readonly T[],
  source: SourceFilter,
  period: PeriodFilter,
  now: Date,
): T[] {
  return journeys.filter((j) => {
    if (source !== 'all' && j.source !== source) return false;
    if (period === 'all') return true;
    const started = new Date(j.startedAt);
    if (Number.isNaN(started.getTime())) return false;
    if (started.getFullYear() !== now.getFullYear()) return false;
    return period === 'year' || started.getMonth() === now.getMonth();
  });
}

export function totalDistanceM<T>(journeys: readonly T[], distanceOf: (j: T) => number): number {
  return journeys.reduce((sum, j) => sum + Math.max(0, distanceOf(j)), 0);
}
