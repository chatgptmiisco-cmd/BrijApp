export interface SavedFilter { name: string; value: Record<string, string> }
const key = (scope: string) => `mb-admin-filters:${scope}`;
export function loadFilters(scope: string): SavedFilter[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(scope)) ?? '[]') as unknown;
    return Array.isArray(v) ? (v as SavedFilter[]).filter((f) => typeof f?.name === 'string' && typeof f?.value === 'object') : [];
  } catch {
    return [];
  }
}
export function saveFilter(scope: string, f: SavedFilter): SavedFilter[] {
  const next = [...loadFilters(scope).filter((x) => x.name !== f.name), f].slice(-12);
  localStorage.setItem(key(scope), JSON.stringify(next));
  return next;
}
export function deleteFilter(scope: string, name: string): SavedFilter[] {
  const next = loadFilters(scope).filter((x) => x.name !== name);
  localStorage.setItem(key(scope), JSON.stringify(next));
  return next;
}
