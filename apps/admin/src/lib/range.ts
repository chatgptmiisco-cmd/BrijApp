export interface Range { from: string; to: string; preset: '7d' | '14d' | '30d' | '90d' | 'custom' }
const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export function presetRange(preset: Exclude<Range['preset'], 'custom'>, today = new Date()): Range {
  const days = { '7d': 7, '14d': 14, '30d': 30, '90d': 90 }[preset];
  const from = new Date(today);
  from.setDate(from.getDate() - (days - 1));
  return { from: iso(from), to: iso(today), preset };
}
export const rangeDays = (r: Range): number => Math.round((Date.parse(r.to) - Date.parse(r.from)) / 86400000) + 1;
export const rangeLabel = (r: Range): string => (r.preset === 'custom' ? `${r.from} to ${r.to}` : `Last ${rangeDays(r)} days`);
