import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.ts';
import type { Page } from '../lib/types.ts';

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: api.me, staleTime: 5 * 60_000 });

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
