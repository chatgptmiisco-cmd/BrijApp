import { FESTIVAL_THEME_IDS, type FestivalThemeId } from './palettes.ts';

/**
 * Festival calendar. Lunar festival dates move every year, so this is DATA, not logic: a list of
 * windows (inclusive, local calendar dates, "YYYY-MM-DD"). The admin console will later supply the
 * list; the app falls back to this built-in one. Windows run a few days either side of the day so a
 * one-day difference between panchangs never misses the festival.
 *
 * 2027 dates cross-checked against several published calendars (Holi, Janmashtami and Dussehra differ
 * by a day between sources). Confirm with the temple panchang before relying on any single day.
 */
export interface FestivalWindow {
  readonly theme: FestivalThemeId;
  readonly start: string;
  readonly end: string;
}

export const BUILT_IN_FESTIVAL_WINDOWS: readonly FestivalWindow[] = [
  { theme: 'makarSankranti', start: '2027-01-13', end: '2027-01-16' },
  { theme: 'mahaShivratri', start: '2027-03-04', end: '2027-03-07' },
  { theme: 'holi', start: '2027-03-17', end: '2027-03-24' },
  { theme: 'ramNavami', start: '2027-04-13', end: '2027-04-16' },
  { theme: 'rakshaBandhan', start: '2027-08-15', end: '2027-08-18' },
  { theme: 'janmashtami', start: '2027-08-22', end: '2027-08-26' },
  { theme: 'ganeshChaturthi', start: '2027-09-03', end: '2027-09-14' },
  { theme: 'navratri', start: '2027-09-29', end: '2027-10-08' },
  { theme: 'dussehra', start: '2027-10-09', end: '2027-10-10' },
  { theme: 'diwali', start: '2027-10-25', end: '2027-11-02' },
];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function isFestivalThemeId(value: unknown): value is FestivalThemeId {
  return typeof value === 'string' && (FESTIVAL_THEME_IDS as readonly string[]).includes(value);
}

/** Local calendar day of a Date as "YYYY-MM-DD". */
export function localDayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Keep only well-formed windows (an admin payload may be wrong): known theme, valid days, start <= end. */
export function sanitiseWindows(input: readonly unknown[]): FestivalWindow[] {
  const out: FestivalWindow[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const w = raw as Record<string, unknown>;
    if (!isFestivalThemeId(w.theme)) continue;
    if (typeof w.start !== 'string' || typeof w.end !== 'string') continue;
    if (!ISO_DAY.test(w.start) || !ISO_DAY.test(w.end) || w.start > w.end) continue;
    out.push({ theme: w.theme, start: w.start, end: w.end });
  }
  return out;
}

/** The festival theme in force on `day` ("YYYY-MM-DD"), or null. If windows overlap, the one starting last wins. */
export function activeFestival(
  day: string,
  windows: readonly FestivalWindow[] = BUILT_IN_FESTIVAL_WINDOWS,
): FestivalThemeId | null {
  let best: FestivalWindow | null = null;
  for (const w of windows) {
    if (day < w.start || day > w.end) continue;
    if (!best || w.start > best.start) best = w;
  }
  return best ? best.theme : null;
}

/** The next festival starting after `day` (for the picker preview), or null. */
export function nextFestival(
  day: string,
  windows: readonly FestivalWindow[] = BUILT_IN_FESTIVAL_WINDOWS,
): FestivalWindow | null {
  let best: FestivalWindow | null = null;
  for (const w of windows) {
    if (w.start <= day) continue;
    if (!best || w.start < best.start) best = w;
  }
  return best;
}
