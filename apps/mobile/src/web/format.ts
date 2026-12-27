import { intlLocaleFor, type Locale } from '@mera-braj/i18n';

/**
 * One date format for every web screen, in the app language. A plain "YYYY-MM-DD" is read as that calendar
 * day (never shifted by the time zone); anything else is parsed as an instant. Unparseable values come back unchanged.
 */
export function formatWebDate(value: string | number | Date | null | undefined, language: Locale, withTime = false): string {
  if (value === null || value === undefined || value === '') return '';
  let date: Date;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number) as [number, number, number];
    date = new Date(y, m - 1, d);
  } else {
    date = value instanceof Date ? value : new Date(value);
  }
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return new Intl.DateTimeFormat(intlLocaleFor(language), withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(date);
  } catch {
    return date.toDateString();
  }
}
