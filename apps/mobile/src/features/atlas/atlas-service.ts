import { buildIndex, groupCounts, isMapped, nearby, regionCounts, search, type Filter, type Indexed } from './search.ts';
import { citationsOf, latinLabel } from './text.ts';
import type { AtlasBundle, AtlasDetail, AtlasItem, AtlasMapFeature, AtlasMapResult, AtlasMeta, AtlasPage, AtlasPlace, AtlasRoute } from './types.ts';

/**
 * Framework-free atlas service: pagination, search, filtering, detail assembly and map clustering run HERE
 * (in the development atlas server, scripts/atlas-api.mjs), never in the app. The app only receives one page,
 * one detail record or one map tile at a time. The bundle it reads is the database-generated schema-2 file.
 */
export const MAX_PAGE = 50;

export interface ListParams {
  readonly q?: string;
  readonly group?: string | null;
  readonly state?: string | null;
  readonly district?: string | null;
  readonly near?: { readonly lat: number; readonly lon: number; readonly radiusM: number } | null;
  readonly cursor?: string | null;
  readonly limit?: number;
}
export interface MapParams {
  readonly bbox: readonly [number, number, number, number];   // west, south, east, north
  readonly zoom: number;
  readonly q?: string;
  readonly group?: string | null;
  readonly state?: string | null;
  readonly district?: string | null;
}

export const slimItem = (p: AtlasPlace, meters?: number): AtlasItem => ({
  id: p.id, n: p.n, nm: p.nm, g: p.g, k: p.k, st: p.st, di: p.di, set: p.set, gp: p.gp, lat: p.lat, lon: p.lon,
  ...(meters !== undefined ? { d: Math.round(meters) } : {}),
});

/** Ids of the claims a place's profile cites (listed as evidence on its detail screen). */
export function evidenceIds(place: AtlasPlace): string[] {
  const ids = new Set<string>(place.pf?.c ?? []);
  for (const t of [place.pf?.short, place.pf?.spiritual, place.pf?.historical]) for (const s of Object.values(t ?? {})) for (const c of citationsOf(s ?? '')) ids.add(c);
  return [...ids];
}

const asNum = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export function createAtlasService(bundle: AtlasBundle) {
  const places = bundle.places;
  const byId = new Map(places.map((p) => [p.id, p]));
  const claims = new Map(Object.entries(bundle.claims));
  const index: Indexed[] = buildIndex(places);
  const dest = new Set(bundle.groups.filter((g) => g.dest).map((g) => g.id));
  const counts = groupCounts(places);
  const mappedAll = places.filter(isMapped);
  const defaultList = places
    .filter((p) => dest.has(p.g))
    .sort((a, b) => Number(isMapped(b)) - Number(isMapped(a)) || (a.n.en ?? a.n.raw ?? a.id).localeCompare(b.n.en ?? b.n.raw ?? b.id));
  const lru = new Map<string, readonly { place: AtlasPlace; meters?: number }[]>();

  const slim = slimItem;
  const remember = (key: string, rows: readonly { place: AtlasPlace; meters?: number }[]) => {
    lru.set(key, rows);
    if (lru.size > 24) lru.delete(lru.keys().next().value as string);
    return rows;
  };

  function rows(p: ListParams): readonly { place: AtlasPlace; meters?: number }[] {
    const filter: Filter = { group: p.group ?? null, state: p.state ?? null, district: p.district ?? null };
    const key = JSON.stringify([p.q?.trim() ?? '', filter, p.near ?? null]);
    const hit = lru.get(key);
    if (hit) return hit;
    if (p.near) {
      return remember(key, nearby(places, p.near.lat, p.near.lon, p.near.radiusM, { ...filter, mappedOnly: true }, 400).map((x) => ({ place: x.place, meters: x.meters })));
    }
    const q = (p.q ?? '').trim();
    if (q.length >= 2 || filter.group || filter.state || filter.district) return remember(key, search(index, q, filter, 5000).map((place) => ({ place })));
    return remember(key, defaultList.map((place) => ({ place })));
  }

  return {
    meta(): AtlasMeta {
      return {
        schema: bundle.schema,
        note: bundle.note,
        total: places.length,
        mapped: mappedAll.length,
        groups: bundle.groups.map((g) => ({ ...g, total: counts.get(g.id)?.total ?? 0, mapped: counts.get(g.id)?.mapped ?? 0 })),
        regions: regionCounts(places, bundle.groups),
        hasRoutes: bundle.routes.length > 0,
      };
    },

    list(p: ListParams): AtlasPage {
      const all = rows(p);
      const limit = Math.max(1, Math.min(MAX_PAGE, Math.floor(asNum(p.limit, 20))));
      const start = Math.max(0, Number.parseInt(p.cursor ?? '0', 10) || 0);
      const slice = all.slice(start, start + limit);
      const end = start + slice.length;
      return { items: slice.map((r) => slim(r.place, r.meters)), next: end < all.length ? String(end) : null, total: all.length };
    },

    detail(id: string): AtlasDetail | null {
      const place = byId.get(id);
      if (!place) return null;
      const evidence = evidenceIds(place).flatMap((cid) => {
        const claim = claims.get(cid);
        return claim ? [{ id: cid, claim, source: bundle.attribution[claim.s] ?? claim.s }] : [];
      });
      let near: AtlasDetail['near'] = { dest: [], fac: [] };
      if (isMapped(place)) {
        const all = nearby(places, place.lat as number, place.lon as number, 3000, { mappedOnly: true }, 60, place.id);
        near = {
          dest: all.filter((x) => dest.has(x.place.g) && x.place.g !== 'village').slice(0, 6).map((x) => slim(x.place, x.meters)),
          fac: all.filter((x) => x.place.g === 'facility').slice(0, 4).map((x) => slim(x.place, x.meters)),
        };
      }
      return { place, evidence, near };
    },

    map(p: MapParams): AtlasMapResult {
      const filter: Filter = { group: p.group ?? null, state: p.state ?? null, district: p.district ?? null };
      const q = (p.q ?? '').trim();
      const pool = q.length >= 2 || filter.group || filter.state || filter.district ? search(index, q, filter, 5000).filter(isMapped) : mappedAll;
      const [w, s, e, n] = p.bbox;
      const padX = (e - w) * 0.2, padY = (n - s) * 0.2;
      const inside = pool.filter((x) => (x.lon as number) >= w - padX && (x.lon as number) <= e + padX && (x.lat as number) >= s - padY && (x.lat as number) <= n + padY);
      const asPoint = (x: AtlasPlace): AtlasMapFeature => ({ t: 'p', id: x.id, lat: x.lat as number, lon: x.lon as number, g: x.g, lab: latinLabel(x.n.en, x.n.raw), r: x.tier === 'restricted' });
      if (p.zoom >= 14 || inside.length <= 120) return { features: inside.slice(0, 800).map(asPoint), inBox: inside.length };
      const cell = (360 / (256 * 2 ** p.zoom)) * 60;   // ~60 screen pixels
      const cells = new Map<string, AtlasPlace[]>();
      for (const x of inside) {
        const key = `${Math.floor((x.lon as number) / cell)}:${Math.floor((x.lat as number) / cell)}`;
        const arr = cells.get(key);
        if (arr) arr.push(x); else cells.set(key, [x]);
      }
      const features: AtlasMapFeature[] = [];
      for (const arr of cells.values()) {
        if (arr.length === 1) features.push(asPoint(arr[0]!));
        else features.push({ t: 'c', c: arr.length, lat: arr.reduce((a, x) => a + (x.lat as number), 0) / arr.length, lon: arr.reduce((a, x) => a + (x.lon as number), 0) / arr.length });
      }
      return { features: features.slice(0, 800), inBox: inside.length };
    },

    routes(): readonly AtlasRoute[] {
      return bundle.routes;
    },
  };
}
export type AtlasService = ReturnType<typeof createAtlasService>;
