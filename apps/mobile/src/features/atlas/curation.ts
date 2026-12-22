import { BRIJ_TOWNS } from '../../core/presence/braj-towns.ts';
import { distanceM, searchKey } from './search.ts';
import type { AtlasPlace } from './types.ts';

/**
 * Which atlas places the app shows: only famous / well-documented destinations, each bound to one of the
 * Brij towns, ranked by how widely they are documented. Everything else stays out of the app database
 * (it is archived under BrijApp/braj-atlas-restricted-archive/07_not_used_in_app).
 * Pure and deterministic: the same bundle always gives the same set.
 */
export const CURATED_GROUPS: ReadonlySet<string> = new Set(['temple', 'water', 'ghat', 'forest', 'leela', 'ashram', 'baithak', 'samadhi', 'hill', 'monument', 'stop', 'seva']);
export const MIN_SCORE = 5;
export const PER_TOWN_CAP = 14;

export interface Curated {
  readonly id: string;
  readonly town: string;
  readonly rank: number;
  readonly why: readonly string[];
}

const TOWNS = BRIJ_TOWNS.filter((t) => t.centre);
const FAMOUS_KEYS: ReadonlySet<string> = new Set(BRIJ_TOWNS.flatMap((t) => t.temples.map((x) => searchKey(x.en))));
const FAMOUS_TOWN = new Map(BRIJ_TOWNS.flatMap((t) => t.temples.map((x) => [searchKey(x.en), t.id] as const)));

/** The town a located place belongs to: the nearest town centre within a generous radius, else null. */
export function townOf(p: Pick<AtlasPlace, 'lat' | 'lon'>): string | null {
  if (p.lat === null || p.lon === null) return null;
  let best: string | null = null;
  let bd = Infinity;
  for (const t of TOWNS) {
    const c = t.centre!;
    const d = distanceM(p.lat, p.lon, c.latitude, c.longitude);
    if (d < Math.max(c.radiusM * 1.6, 4000) && d < bd) {
      bd = d;
      best = t.id;
    }
  }
  return best;
}

export function scorePlace(p: AtlasPlace & { readonly ns?: number; readonly wd?: string | null }): { score: number; why: string[] } {
  const why: string[] = [];
  let s = 0;
  const keys = [p.n.en, p.n.raw].filter((x): x is string => !!x).map(searchKey);
  if (keys.some((k) => FAMOUS_KEYS.has(k))) { s += 5; why.push('listed'); }
  if (p.wd) { s += 4; why.push('wikidata'); }
  if (p.vis) { s += 3; why.push('timings'); }
  if (p.ph?.length) { s += 3; why.push('photo'); }
  const lvl = p.pf?.lvl;
  if (lvl && lvl !== 'basic') { s += 2; why.push('profile'); } else if (lvl) s += 1;
  if (p.vl === 'cross_source_corroborated' || (p.ns ?? 1) >= 2) { s += 2; why.push('multi-source'); }
  if (p.sc?.length) { s += 1; why.push('scripture'); }
  return { score: s, why };
}

const nameOf = (p: AtlasPlace) => p.n.en ?? p.n.raw ?? p.id;

/** Picks the famous places and binds each to a town. Highest-scoring first; one entry per (town, name). */
export function curate(places: readonly (AtlasPlace & { readonly ns?: number; readonly wd?: string | null })[]): Curated[] {
  const scored: { p: AtlasPlace; town: string; score: number; why: string[] }[] = [];
  for (const p of places) {
    if (p.k !== 'L' || !CURATED_GROUPS.has(p.g) || !p.n.en) continue;
    if (p.n.en === p.n.en.toLowerCase()) continue; // raw lower-case map tags are duplicates of the proper entry
    const { score, why } = scorePlace(p);
    if (score < MIN_SCORE) continue;
    const town = townOf(p) ?? (FAMOUS_TOWN.get(searchKey(p.n.en)) ?? null);
    if (!town) continue;
    scored.push({ p, town, score, why });
  }
  scored.sort((a, b) => b.score - a.score || nameOf(a.p).localeCompare(nameOf(b.p)) || a.p.id.localeCompare(b.p.id));
  const seen = new Set<string>();
  const perTown = new Map<string, number>();
  const out: Curated[] = [];
  for (const c of scored) {
    const key = `${c.town}|${searchKey(nameOf(c.p))}`;
    if (seen.has(key)) continue;
    const n = perTown.get(c.town) ?? 0;
    if (n >= PER_TOWN_CAP) continue;
    seen.add(key);
    perTown.set(c.town, n + 1);
    out.push({ id: c.p.id, town: c.town, rank: c.score, why: c.why });
  }
  return out;
}

/** The thumbnail file of a place (first photograph), or null: the app then draws the temple illustration. */
export const thumbFile = (p: AtlasPlace): string | null => p.ph?.[0]?.f ?? null;
