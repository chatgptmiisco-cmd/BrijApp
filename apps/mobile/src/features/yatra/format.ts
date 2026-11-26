/** Display helpers for journeys. Pure; locale-aware through Intl, with safe fallbacks. */

export function metersToKm(m: number): number {
  return Math.max(0, m) / 1000;
}

/** "20.8" — one decimal, grouped per locale; never rounds a non-zero distance down to "0.0". */
export function formatKm(meters: number, intlLocale: string): string {
  const km = metersToKm(meters);
  const shown = km > 0 && km < 0.05 ? 0.1 : km;
  try {
    return new Intl.NumberFormat(intlLocale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(shown);
  } catch {
    return shown.toFixed(1);
  }
}

/** "1:05:09" or "5:09" from milliseconds (active time, excluding unknown intervals). */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Date in the journey's own time zone, long form. Falls back to the ISO date if Intl cannot. */
export function formatJourneyDate(iso: string, timeZone: string, intlLocale: string): string {
  try {
    return new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium', timeZone }).format(
      new Date(iso),
    );
  } catch {
    return iso.slice(0, 10);
  }
}

export type SignalQuality = 'none' | 'good' | 'degraded';

/** Signal label from how recently and how accurately the last accepted fix arrived. */
export function signalQuality(input: {
  lastFixAgeMs: number | null;
  lastAccuracyM: number | null;
  goodAccuracyM?: number;
  staleAfterMs?: number;
}): SignalQuality {
  const { lastFixAgeMs, lastAccuracyM, goodAccuracyM = 30, staleAfterMs = 30_000 } = input;
  if (lastFixAgeMs === null || lastAccuracyM === null || lastFixAgeMs > staleAfterMs) return 'none';
  return lastAccuracyM <= goodAccuracyM ? 'good' : 'degraded';
}

/**
 * Validate a manually entered past date. Rejects impossible dates (31 Feb), years before 1900 and
 * dates later than `today` (a plain YYYY-MM-DD); returns the ISO date or null.
 */
export function parseManualDate(
  day: string,
  month: string,
  year: string,
  today: string,
): string | null {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (![d, m, y].every(Number.isInteger) || y < 1900 || m < 1 || m > 12 || d < 1) return null;
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d)
    return null;
  const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso > today ? null : iso;
}

/** Distance in km typed by the user ("21", "20.8", "20,8"); 0 < km <= 1000, else null. */
export function parseKm(input: string): number | null {
  const n = Number(input.trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n <= 1000 ? n : null;
}
