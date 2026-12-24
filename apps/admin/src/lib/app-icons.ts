/**
 * App Icon Studio: pure helpers (no React). The server (get_app_icon_config and the admin RPCs) is the authority; these only
 * support the screen: artwork URLs, Indian Standard Time handling, a conflict pre-check, the calendar grid and a "what would apply" preview.
 */
import type { AppIconsAdmin, IconCatalogueRow, IconScheduleRow, IconSettings } from './types.ts';

export const IST = 'Asia/Kolkata';
export const DEFAULT_ID = 'default';
export const MAX_WINDOW_DAYS = 45;
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** India has no daylight saving: IST is always UTC+05:30. */
export const IST_OFFSET_MS = 330 * MIN;

/** Original artwork (512 px copy of the app's own icon). `null` / 'default' is the built-in brand icon. */
export const iconArt = (id: string | null | undefined): string => `${import.meta.env?.BASE_URL ?? '/'}app-icons/${id && id !== DEFAULT_ID ? id : DEFAULT_ID}.webp`;

export const canEditIcons = (role: string | undefined): boolean => role === 'owner' || role === 'content_manager';

/** "2027-03-22 00:00" or "2027-03-22T00:00" (IST wall clock) -> instant in ms. */
export function istToMs(local: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(local);
  if (!m) return NaN;
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!) - IST_OFFSET_MS;
}

/** Instant in ms -> IST wall clock as "YYYY-MM-DDTHH:mm" (what a datetime-local input holds). */
export function msToIstInput(ms: number): string {
  const d = new Date(ms + IST_OFFSET_MS);
  return d.toISOString().slice(0, 16);
}

/** The IST calendar day of an instant, "YYYY-MM-DD". */
export const istDay = (ms: number): string => msToIstInput(ms).slice(0, 10);

export function formatIst(ms: number, opts: { time?: boolean } = {}): string {
  const d = new Date(ms + IST_OFFSET_MS);
  const date = d.toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
  if (!opts.time) return date;
  return `${date}, ${d.toISOString().slice(11, 16)} IST`;
}

export function countdown(targetMs: number, nowMs: number): string {
  const diff = targetMs - nowMs;
  if (diff <= 0) return 'now';
  const days = Math.floor(diff / DAY);
  if (days >= 2) return `in ${days} days`;
  const hours = Math.floor(diff / (60 * MIN));
  if (hours >= 1) return `in ${hours} hour${hours === 1 ? '' : 's'}`;
  return `in ${Math.max(1, Math.round(diff / MIN))} min`;
}

export interface Draft { festival: string; icon: string; startsLocal: string; endsLocal: string }

export type DraftProblem = 'name' | 'icon' | 'dates' | 'order' | 'length' | null;
export function draftProblem(d: Draft): DraftProblem {
  if (d.festival.trim().length < 2) return 'name';
  if (!d.icon) return 'icon';
  const a = istToMs(d.startsLocal);
  const b = istToMs(d.endsLocal);
  if (Number.isNaN(a) || Number.isNaN(b)) return 'dates';
  if (b <= a) return 'order';
  if (b - a > MAX_WINDOW_DAYS * DAY) return 'length';
  return null;
}

/** Early warning only (the database refuses overlaps for real): the published window this draft would collide with. */
export function findConflict(d: Draft, schedules: readonly IconScheduleRow[], ignoreId?: string): IconScheduleRow | null {
  const a = istToMs(d.startsLocal);
  const b = istToMs(d.endsLocal);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return schedules.find((s) => s.published && s.id !== ignoreId && Date.parse(s.startsAt) < b && a < Date.parse(s.endsAt)) ?? null;
}

export function statusOf(s: Pick<IconScheduleRow, 'published' | 'startsAt' | 'endsAt'>, nowMs: number): IconScheduleRow['status'] {
  if (!s.published) return 'draft';
  if (nowMs < Date.parse(s.startsAt)) return 'upcoming';
  return nowMs < Date.parse(s.endsAt) ? 'live' : 'ended';
}

/** The next published window that has not started yet (the earliest). */
export function nextUpcoming(schedules: readonly IconScheduleRow[], nowMs: number): IconScheduleRow | null {
  return [...schedules].filter((s) => statusOf(s, nowMs) === 'upcoming').sort((x, y) => Date.parse(x.startsAt) - Date.parse(y.startsAt))[0] ?? null;
}

const available = (cat: readonly IconCatalogueRow[], id: string | null) => !!id && cat.some((c) => c.id === id && c.available);

/**
 * What phones with Follow Brij would show. Same order as the server: live window, else pinned, else default, else the built-in icon.
 * Used only while remote switching is OFF (the server then answers "nothing"), to show what turning it on would do.
 */
export function wouldApply(data: Pick<AppIconsAdmin, 'catalogue' | 'schedules'> & { settings: IconSettings }, nowMs: number): { icon: string | null; source: 'schedule' | 'pinned' | 'default'; festival: string | null } {
  const live = data.schedules.find((s) => statusOf(s, nowMs) === 'live' && available(data.catalogue, s.icon));
  if (live) return { icon: live.icon, source: 'schedule', festival: live.festival };
  if (available(data.catalogue, data.settings.activeIcon)) return { icon: data.settings.activeIcon, source: 'pinned', festival: null };
  if (available(data.catalogue, data.settings.defaultIcon)) return { icon: data.settings.defaultIcon, source: 'default', festival: null };
  return { icon: null, source: 'default', festival: null };
}

/** What returns once a window ends: the pinned icon, else the default, else the built-in icon. */
export function restoreAfter(settings: IconSettings, catalogue: readonly IconCatalogueRow[]): string | null {
  if (available(catalogue, settings.activeIcon)) return settings.activeIcon;
  if (available(catalogue, settings.defaultIcon)) return settings.defaultIcon;
  return null;
}

export interface CalendarBar { id: string; row: IconScheduleRow; startCol: number; span: number; startsHere: boolean; endsHere: boolean }
export interface CalendarWeek { days: { date: string; inMonth: boolean }[]; bars: CalendarBar[] }

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A Monday-first month grid in IST, with each schedule as bars per week (so a multi-day festival is one continuous strip). `month` = "YYYY-MM". */
export function monthGrid(month: string, schedules: readonly IconScheduleRow[]): CalendarWeek[] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = Date.UTC(y, m - 1, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const gridStart = first - lead * DAY;
  const monthEnd = Date.UTC(y, m, 0);
  const weeks = Math.ceil((lead + (monthEnd - first) / DAY + 1) / 7);
  const out: CalendarWeek[] = [];
  for (let w = 0; w < weeks; w++) {
    const days = Array.from({ length: 7 }, (_, i) => {
      const ms = gridStart + (w * 7 + i) * DAY;
      return { date: ymd(ms), inMonth: new Date(ms).getUTCMonth() === m - 1 };
    });
    const bars: CalendarBar[] = [];
    for (const row of schedules) {
      const s = istDay(Date.parse(row.startsAt));
      const e = istDay(Date.parse(row.endsAt) - 1); // the end is exclusive: a window ending at 00:00 does not touch that day
      const a = days.findIndex((d) => d.date >= s && d.date <= e);
      if (a === -1) continue;
      let b = a;
      while (b + 1 < 7 && days[b + 1]!.date <= e) b++;
      bars.push({ id: `${row.id}-${w}`, row, startCol: a, span: b - a + 1, startsHere: days[a]!.date === s, endsHere: days[b]!.date === e });
    }
    out.push({ days, bars: stackBars(bars) });
  }
  return out;
}

/** Windows never overlap (the database forbids it), so every bar fits in one row. */
const stackBars = (bars: CalendarBar[]) => bars.sort((x, y) => x.startCol - y.startCol);

export const monthOf = (ms: number): string => istDay(ms).slice(0, 7);
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const t = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
}
export const monthLabel = (month: string): string => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', month: 'long', year: 'numeric' });

/** A default new window: tomorrow 00:00 IST for two days. */
export function defaultDraft(nowMs: number, icon = ''): Draft {
  const t = istDay(nowMs + DAY);
  return { festival: '', icon, startsLocal: `${t}T00:00`, endsLocal: `${istDay(nowMs + 3 * DAY)}T00:00` };
}
