/**
 * Calendar-date helpers for Sankalp (spec §25.2). A "local date" is a plain `YYYY-MM-DD` string in
 * the goal's own time zone, computed ONCE when an event is logged and never rewritten: changing the
 * phone's zone later does not move past entries. All arithmetic is done in UTC on those strings, so
 * it is immune to daylight-saving and device-zone changes.
 */

export type LocalDate = string; // 'YYYY-MM-DD'

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string') return false;
  const m = PATTERN.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
  return (
    d.getUTCFullYear() === +m[1]! && d.getUTCMonth() === +m[2]! - 1 && d.getUTCDate() === +m[3]!
  );
}

function toUtc(date: LocalDate): Date {
  if (!isLocalDate(date)) throw new RangeError(`Invalid local date: ${date}`);
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(d: Date): LocalDate {
  return d.toISOString().slice(0, 10);
}

/** The calendar date in `timeZone` at the instant `ms`. */
export function localDateOf(ms: number, timeZone: string): LocalDate {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

/** Monday = 0 … Sunday = 6 (weeks start on Monday by default, spec §25.2). */
export function weekdayMonday0(date: LocalDate): number {
  return (toUtc(date).getUTCDay() + 6) % 7;
}

export function startOfWeek(date: LocalDate): LocalDate {
  return addDays(date, -weekdayMonday0(date));
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

export function monthRange(date: LocalDate): { from: LocalDate; to: LocalDate } {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const mm = String(m).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(daysInMonth(y, m)).padStart(2, '0')}` };
}

export function weekRange(date: LocalDate): { from: LocalDate; to: LocalDate } {
  const from = startOfWeek(date);
  return { from, to: addDays(from, 6) };
}

export function compareDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Inclusive list of dates between two local dates (bounded to protect against huge ranges). */
export function eachDay(from: LocalDate, to: LocalDate, max = 400): LocalDate[] {
  const out: LocalDate[] = [];
  for (let d = from; compareDates(d, to) <= 0 && out.length < max; d = addDays(d, 1)) out.push(d);
  return out;
}
