const nf = new Intl.NumberFormat('en-IN');

export const num = (n: number | null | undefined): string => (n === null || n === undefined ? '-' : nf.format(n));

/** 1,234 -> 1.2K, 1,250,000 -> 1.3M (Indian grouping is used for full numbers, short form for tiles). */
export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e7) return `${(n / 1e7).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (a >= 1e5) return `${(n / 1e5).toFixed(1).replace(/\.0$/, '')}L`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export const rupees = (paise: number | null | undefined): string => (paise === null || paise === undefined ? '-' : `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);

export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return 'just now';
  if (s < 90) return '1 min ago';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const when = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';

export const shortDay = (iso: string): string => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const shortId = (id: string): string => id.slice(0, 8);

export const title = (s: string): string => s.replace(/[_-]+/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Sum of a numeric field over a series. */
export const sum = <T,>(rows: readonly T[], pick: (r: T) => number): number => rows.reduce((a, r) => a + pick(r), 0);

/** Percentage change of the last `n` points against the `n` before them; null when there is nothing to compare. */
export function trend(values: readonly number[], n = 7): number | null {
  if (values.length < n * 2) return null;
  const recent = values.slice(-n).reduce((a, b) => a + b, 0);
  const before = values.slice(-n * 2, -n).reduce((a, b) => a + b, 0);
  if (before === 0) return recent === 0 ? 0 : null;
  return Math.round(((recent - before) / before) * 100);
}
