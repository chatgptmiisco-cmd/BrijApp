import { atlasBaseUrl, atlasKey } from './atlas-data';
import { plain, searchKey } from './search';
import type { AtlasDetail, AtlasMapResult, AtlasMeta, AtlasPage, AtlasRoute } from './types';

export class AtlasApiError extends Error {
  constructor(readonly kind: 'not_configured' | 'network' | 'timeout' | 'http' | 'aborted', message: string, readonly status?: number) {
    super(message);
  }
}

const TIMEOUT_MS = 15_000;

/** Calls a read-only atlas RPC of the Supabase project (PostgREST). The publishable key is public; the tables are select-only. */
async function rpc<T>(name: string, args: Readonly<Record<string, unknown>> = {}, signal?: AbortSignal): Promise<T> {
  const base = atlasBaseUrl();
  const key = atlasKey();
  if (!base || !key) throw new AtlasApiError('not_configured', 'Supabase URL / publishable key are not set');
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, TIMEOUT_MS);
  const onAbort = () => ctl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(`${base}/rest/v1/rpc/${name}`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new AtlasApiError('http', `Atlas request answered ${res.status}`, res.status);
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof AtlasApiError) throw e;
    if (timedOut) throw new AtlasApiError('timeout', 'The atlas did not answer in time');
    if (signal?.aborted) throw new AtlasApiError('aborted', 'aborted');
    throw new AtlasApiError('network', 'Could not reach the atlas');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export interface PlaceQuery {
  readonly q?: string;
  readonly group?: string | null;
  readonly state?: string | null;
  readonly district?: string | null;
  readonly town?: string | null;
  readonly near?: { readonly lat: number; readonly lon: number; readonly radius?: number } | null;
}

/** Plain text and consonant skeleton of the query (same functions the data was indexed with), computed on the phone. */
function searchArgs(q: string | undefined): { q_text: string; q_key: string } {
  const t = (q ?? '').trim();
  return t.length >= 2 ? { q_text: plain(t), q_key: searchKey(t) } : { q_text: '', q_key: '' };
}

export const atlasApi = {
  meta: (signal?: AbortSignal) => rpc<AtlasMeta>('atlas_meta', {}, signal),
  places: (query: PlaceQuery, cursor: string | null, limit: number, signal?: AbortSignal) =>
    rpc<AtlasPage>('atlas_list', {
      ...searchArgs(query.q), p_group: query.group ?? null, p_state: query.state ?? null, p_district: query.district ?? null, p_town: query.town ?? null,
      p_lat: query.near?.lat ?? null, p_lon: query.near?.lon ?? null, p_radius: query.near?.radius ?? 5000,
      p_cursor: cursor ? Number.parseInt(cursor, 10) || 0 : 0, p_limit: limit,
    }, signal),
  detail: async (id: string, signal?: AbortSignal) => {
    const d = await rpc<AtlasDetail | null>('atlas_detail', { p_id: id }, signal);
    if (!d) throw new AtlasApiError('http', 'Place not found', 404);
    return d;
  },
  map: (bbox: readonly [number, number, number, number], zoom: number, query: PlaceQuery, signal?: AbortSignal) =>
    rpc<AtlasMapResult>('atlas_map', {
      p_west: bbox[0], p_south: bbox[1], p_east: bbox[2], p_north: bbox[3], p_zoom: zoom,
      ...searchArgs(query.q), p_group: query.group ?? null, p_state: query.state ?? null, p_district: query.district ?? null,
    }, signal),
  routes: (signal?: AbortSignal) => rpc<readonly AtlasRoute[]>('atlas_routes', {}, signal),
};
