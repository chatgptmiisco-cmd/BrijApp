import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api.ts';
import { useAuth } from './useAuth.tsx';
import type { Page } from '../lib/types.ts';

/**
 * Asks the server for this person's admin role. Only runs once a session exists, and is keyed by the signed-in user:
 * asking before sign-in (no token yet) gets "forbidden", and that answer used to be kept and shown as "No admin role".
 */
export const useMe = () => {
  const { session } = useAuth();
  const uid = session?.user?.id ?? 'none';
  return useQuery({ queryKey: ['me', uid], queryFn: api.me, enabled: !!session, staleTime: 5 * 60_000, retry: (n, e) => !(e instanceof ApiError && e.kind === 'forbidden') && n < 2 });
};

/** Server-side paging: the first page loads when a table opens, the next only when "Load more" is pressed. */
export function usePaged<T>(key: readonly unknown[], fetcher: (cursor: number) => Promise<Page<T>>, opts: { refetchMs?: number } = {}) {
  const q = useInfiniteQuery({ queryKey: key, initialPageParam: 0, queryFn: ({ pageParam }) => fetcher(pageParam), getNextPageParam: (p) => p.next, refetchInterval: opts.refetchMs });
  return {
    rows: q.data?.pages.flatMap((p) => p.items) ?? [],
    total: q.data?.pages[0]?.total ?? 0,
    loading: q.isPending,
    error: q.isError ? q.error : undefined,
    hasMore: q.hasNextPage,
    loadingMore: q.isFetchingNextPage,
    loadMore: () => void q.fetchNextPage(),
    refetch: () => void q.refetch(),
    fetching: q.isFetching,
  };
}
