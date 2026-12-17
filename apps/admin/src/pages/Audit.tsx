import { useInfiniteQuery } from '@tanstack/react-query';
import { ScrollText } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Row, Skeleton, TableShell, Td } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { ago, num, when } from '../lib/format.ts';

export function Audit() {
  const q = useInfiniteQuery({ queryKey: ['audit'], initialPageParam: 0, queryFn: ({ pageParam }) => api.audit(pageParam), getNextPageParam: (p) => p.next });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  const total = q.data?.pages[0]?.total ?? 0;
  return (
    <>
      <PageHeader title="Audit trail" subtitle="Append-only record of privileged actions. Actors appear as a short fingerprint, not an id." />
      <Card pad={false}>
        {q.isPending ? <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
          : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          : rows.length === 0 ? <EmptyState icon={<ScrollText className="size-6" />} title="Nothing recorded yet" />
          : (
            <>
              <TableShell head={['When', 'Action', 'Target', 'Actor', 'Reason']}>
                {rows.map((r, i) => (
                  <Row key={r.id} i={i}>
                    <Td className="whitespace-nowrap text-ink-500" ><span title={when(r.created_at)}>{ago(r.created_at)}</span></Td>
                    <Td><Badge tone="maroon">{r.action}</Badge></Td>
                    <Td>{r.entity_type}{r.entity_id ? <span className="ml-1 font-mono text-xs text-ink-500">{r.entity_id}</span> : null}</Td>
                    <Td className="font-mono text-xs">{r.actor_role ?? ''} {r.actor}</Td>
                    <Td className="text-ink-500">{r.reason ?? ''}</Td>
                  </Row>
                ))}
              </TableShell>
              <div className="flex items-center justify-between border-t border-ink-100 p-4 text-sm text-ink-500 dark:border-white/5">
                <span>Showing {num(rows.length)} of {num(total)}</span>
                {q.hasNextPage ? <Button variant="ghost" busy={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>Load more</Button> : null}
              </div>
            </>
          )}
      </Card>
    </>
  );
}
