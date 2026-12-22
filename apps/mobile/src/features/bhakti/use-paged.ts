import { useCallback, useEffect, useState } from 'react';
import type { Page, Result } from './bhakti-api';

interface Loaded<T> {
  key: string;
  items: T[];
  total: number;
  busy: boolean;
  error: 'unavailable' | 'network' | null;
}

/**
 * Loads a list ten rows at a time. `key` identifies the query (filters, search, tab): when it changes the list starts again from the
 * first page. Nothing is fetched while `enabled` is false, so a tab that is not open does no work. `loadMore` fetches the next page.
 */
export function usePaged<T extends { id: string }>(key: string, enabled: boolean, fetchPage: (offset: number) => Promise<Result<Page<T>>>) {
  const [res, setRes] = useState<Loaded<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const full = `${key}#${attempt}`;

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void fetchPage(0).then((r) => {
      if (!live) return;
      setRes(r.ok ? { key: full, items: r.data.items, total: r.data.total, busy: false, error: null } : { key: full, items: [], total: 0, busy: false, error: r.reason });
    });
    return () => {
      live = false;
    };
    // fetchPage is rebuilt every render; `full` already captures everything it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, enabled]);

  const current = res && res.key === full ? res : null;
  const loadMore = useCallback(() => {
    if (!current || current.busy || current.error || current.items.length >= current.total) return;
    const offset = current.items.length;
    setRes({ ...current, busy: true });
    void fetchPage(offset).then((r) => {
      setRes((now) => {
        if (!now || now.key !== full) return now;
        if (!r.ok) return { ...now, busy: false };
        const seen = new Set(now.items.map((i) => i.id));
        return { ...now, busy: false, total: r.data.total, items: [...now.items, ...r.data.items.filter((i) => !seen.has(i.id))] };
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, full]);

  return {
    items: current?.items ?? [],
    total: current?.total ?? 0,
    loading: enabled && !current,
    loadingMore: current?.busy ?? false,
    error: current?.error ?? null,
    loadMore,
    retry: () => setAttempt((n) => n + 1),
  };
}
