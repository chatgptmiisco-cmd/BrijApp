import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { atlasApi, AtlasApiError, type PlaceQuery } from './atlas-client';
import type { AtlasDetail, AtlasItem, AtlasMapResult, AtlasMeta } from './types';

export type Status = 'loading' | 'ok' | 'error';
export interface Failure { readonly kind: AtlasApiError['kind']; readonly message: string }
const fail = (e: unknown): Failure => (e instanceof AtlasApiError ? { kind: e.kind, message: e.message } : { kind: 'network', message: 'Unexpected error' });

let metaCache: AtlasMeta | null = null;
/** Directory counts and region list (one small request, cached for the session). */
export function useAtlasMeta(): { meta: AtlasMeta | null; status: Status; failure: Failure | null; retry: () => void } {
  const [state, setState] = useState<{ meta: AtlasMeta | null; failure: Failure | null; attempt: number }>({ meta: metaCache, failure: null, attempt: 0 });
  useEffect(() => {
    if (state.meta) return;
    const ctl = new AbortController();
    atlasApi.meta(ctl.signal).then(
      (m) => { metaCache = m; setState((s) => ({ ...s, meta: m, failure: null })); },
      (e) => { if (!ctl.signal.aborted) setState((s) => ({ ...s, failure: fail(e) })); },
    );
    return () => ctl.abort();
  }, [state.meta, state.attempt]);
  const retry = useCallback(() => setState((s) => ({ meta: s.meta, failure: null, attempt: s.attempt + 1 })), []);
  return { meta: state.meta, status: state.meta ? 'ok' : state.failure ? 'error' : 'loading', failure: state.failure, retry };
}

interface PagedState { key: string; items: readonly AtlasItem[]; next: string | null; total: number; failure: Failure | null; more: boolean; done: boolean }

/**
 * Infinite list backed by server-side pagination: the first page loads when the list opens (or the query changes),
 * further pages only when `loadMore` is called (the list reached its end). Responses for a stale query are dropped.
 */
export function usePagedPlaces(query: PlaceQuery, pageSize = 20, enabled = true) {
  const key = useMemo(() => JSON.stringify([query.q ?? '', query.group ?? null, query.state ?? null, query.district ?? null, query.town ?? null, query.near ?? null, pageSize, enabled]), [query, pageSize, enabled]);
  const [s, setS] = useState<PagedState>({ key: '', items: [], next: null, total: 0, failure: null, more: false, done: false });
  const [attempt, setAttempt] = useState(0);
  const live = useRef({ key, query, pageSize });
  useEffect(() => { live.current = { key, query, pageSize }; });
  const inFlight = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const ctl = new AbortController();
    inFlight.current = true;
    atlasApi.places(live.current.query, null, live.current.pageSize, ctl.signal).then(
      (p) => { inFlight.current = false; setS({ key, items: p.items, next: p.next, total: p.total, failure: null, more: false, done: true }); },
      (e) => { inFlight.current = false; if (!ctl.signal.aborted) setS({ key, items: [], next: null, total: 0, failure: fail(e), more: false, done: true }); },
    );
    return () => { ctl.abort(); inFlight.current = false; };
  }, [key, enabled, attempt]);

  const current = s.key === key && s.done;
  const loadMore = useCallback(() => {
    if (!current || !s.next || inFlight.current) return;
    inFlight.current = true;
    const at = live.current.key;
    setS((x) => ({ ...x, more: true }));
    atlasApi.places(live.current.query, s.next, live.current.pageSize).then(
      (p) => { inFlight.current = false; setS((x) => (x.key === at ? { ...x, items: [...x.items, ...p.items], next: p.next, total: p.total, more: false, failure: null } : x)); },
      (e) => { inFlight.current = false; setS((x) => (x.key === at ? { ...x, more: false, failure: fail(e) } : x)); },
    );
  }, [current, s.next]);
  const retry = useCallback(() => { if (s.items.length > 0) { setS((x) => ({ ...x, failure: null })); loadMore(); } else setAttempt((n) => n + 1); }, [s.items.length, loadMore]);

  return {
    items: current ? s.items : ([] as readonly AtlasItem[]),
    total: current ? s.total : 0,
    hasMore: current && s.next !== null,
    status: (!enabled ? 'ok' : !current ? 'loading' : s.failure && s.items.length === 0 ? 'error' : 'ok') as Status,
    loadingMore: current && s.more,
    failure: current ? s.failure : null,
    loadMore,
    retry,
  };
}

const detailCache = new Map<string, AtlasDetail>();
/** One full place record, fetched when a place is opened (and kept for the session). */
export function usePlaceDetail(id: string | null) {
  const [s, setS] = useState<{ id: string | null; detail: AtlasDetail | null; failure: Failure | null; attempt: number }>({ id: null, detail: null, failure: null, attempt: 0 });
  useEffect(() => {
    if (!id || detailCache.has(id)) return;
    const ctl = new AbortController();
    atlasApi.detail(id, ctl.signal).then(
      (d) => { detailCache.set(id, d); if (detailCache.size > 60) detailCache.delete(detailCache.keys().next().value as string); setS((x) => ({ ...x, id, detail: d, failure: null })); },
      (e) => { if (!ctl.signal.aborted) setS((x) => ({ ...x, id, failure: fail(e) })); },
    );
    return () => ctl.abort();
  }, [id, s.attempt]);
  const cached = id ? detailCache.get(id) ?? null : null;
  const detail = cached ?? (s.id === id ? s.detail : null);
  const failure = !detail && s.id === id ? s.failure : null;
  const retry = useCallback(() => setS((x) => ({ ...x, id: null, failure: null, attempt: x.attempt + 1 })), []);
  return { detail, status: (detail ? 'ok' : failure ? 'error' : 'loading') as Status, failure, retry };
}

/** Map features for the current viewport (clustered on the server). Null box = nothing requested yet. */
export function useMapFeatures(box: { bbox: readonly [number, number, number, number]; zoom: number } | null, query: PlaceQuery) {
  const key = useMemo(() => JSON.stringify([box?.bbox.map((x) => Math.round(x * 1000)), box ? Math.round(box.zoom * 10) : null, query.q ?? '', query.group ?? null, query.state ?? null, query.district ?? null]), [box, query]);
  const [s, setS] = useState<{ key: string; result: AtlasMapResult | null; failure: Failure | null }>({ key: '', result: null, failure: null });
  useEffect(() => {
    if (!box) return;
    const ctl = new AbortController();
    atlasApi.map(box.bbox, box.zoom, query, ctl.signal).then(
      (r) => setS({ key, result: r, failure: null }),
      (e) => { if (!ctl.signal.aborted) setS((x) => ({ key, result: x.result, failure: fail(e) })); },
    );
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { result: s.result, failure: s.key === key ? s.failure : null, loading: box !== null && s.key !== key };
}

/** Value that follows `value` after `ms` of quiet (used for search typing). */
export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
