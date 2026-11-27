import type { ContentItem } from '../../core/content/content-sql.ts';
import { numberOrNull, pickLocalized } from '../../core/content/content-types.ts';

/** What the Parivar screens show, built from content items (sample today, published content later). */
export interface CommunityView {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly about: string;
  readonly sample: boolean;
}

export interface EventView {
  readonly id: string;
  readonly communityId: string;
  readonly title: string;
  /** YYYY-MM-DD */
  readonly date: string;
  readonly where: string;
  readonly capacity: number | null;
  readonly sample: boolean;
}

export function toCommunityView(item: ContentItem, lang: string): CommunityView {
  return {
    id: item.id,
    name: pickLocalized(item.data, 'name', lang),
    city: String(item.data.city ?? ''),
    about: pickLocalized(item.data, 'about', lang),
    sample: item.sample,
  };
}

export function toEventView(item: ContentItem, lang: string): EventView {
  return {
    id: item.id,
    communityId: String(item.data.community ?? ''),
    title: pickLocalized(item.data, 'title', lang),
    date: String(item.data.date ?? ''),
    where: item.data.where ? String(item.data.where) : '',
    capacity: numberOrNull(item.data.capacity),
    sample: item.sample,
  };
}

/** Day of month and zero-based month from a YYYY-MM-DD string (no time zone involved). */
export function splitDate(date: string): { day: number; month: number; year: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]) - 1, day: Number(m[3]) };
}

/** Events on or after `today` (YYYY-MM-DD), soonest first. Events with an unreadable date are dropped. */
export function upcomingEvents(events: readonly EventView[], today: string): EventView[] {
  return events
    .filter((e) => splitDate(e.date) !== null && e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

export function citiesOf(communities: readonly CommunityView[]): string[] {
  return [...new Set(communities.map((c) => c.city).filter((c) => c !== ''))].sort((a, b) => a.localeCompare(b));
}

export function filterCommunities(communities: readonly CommunityView[], query: string, city: string): CommunityView[] {
  const q = query.trim().toLowerCase();
  return communities.filter((c) => {
    if (city !== '' && c.city !== city) return false;
    return q === '' || `${c.name} ${c.city} ${c.about}`.toLowerCase().includes(q);
  });
}
