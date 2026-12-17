import { useInfiniteQuery } from '@tanstack/react-query';
import { Mic2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Row, Segmented, Skeleton, TableShell, Td, type Tone } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { ago, num, rupees, shortId, title } from '../lib/format.ts';

const tone = (s: string): Tone => (s === 'COMPLETED' ? 'green' : s === 'FAILED' ? 'red' : s === 'CANCELLED' || s === 'CANCEL_REQUESTED' ? 'gray' : s === 'QUEUED' || s === 'DRAFT' ? 'amber' : 'blue');
const FILTERS = [{ value: '', label: 'All' }, { value: 'QUEUED', label: 'Queued' }, { value: 'COMPLETED', label: 'Completed' }, { value: 'FAILED', label: 'Failed' }] as const;

export function Studio() {
  const [status, setStatus] = useState<string>('');
  const q = useInfiniteQuery({
    queryKey: ['jobs', status],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.jobs(status || undefined, pageParam),
    getNextPageParam: (p) => p.next,
    refetchInterval: 30_000,
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  const total = q.data?.pages[0]?.total ?? 0;
  return (
    <>
      <PageHeader title="Bhajan Studio" subtitle="Generation jobs, newest first. Cost is what the provider charged. Owners' ids and recordings are never shown here." />
      <div className="mb-4"><Segmented label="Job status" value={status} onChange={setStatus} options={FILTERS} /></div>
      <Card pad={false}>
        {q.isPending ? <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
          : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          : rows.length === 0 ? <EmptyState icon={<Mic2 className="size-6" />} title="No jobs" body="Jobs appear when someone generates a bhajan." />
          : (
            <>
              <TableShell head={['Job', 'Mode', 'Status', 'Provider', 'Cost', 'Retries', 'Created', 'Problem']}>
                {rows.map((r, i) => (
                  <Row key={r.id} i={i}>
                    <Td className="font-mono text-xs">{shortId(r.id)}</Td>
                    <Td>{title(r.mode)}</Td>
                    <Td><Badge tone={tone(r.status)} dot>{title(r.status)}</Badge></Td>
                    <Td>{r.provider ?? '-'}</Td>
                    <Td className="tabular-nums">{rupees(r.actual_cost_paise ?? r.estimated_cost_paise)}{r.actual_cost_paise === null && r.estimated_cost_paise !== null ? <span className="ml-1 text-xs text-ink-400">est.</span> : null}</Td>
                    <Td className="tabular-nums">{r.retry_count}</Td>
                    <Td className="text-ink-500">{ago(r.created_at)}</Td>
                    <Td className="text-red-600">{r.error_category ?? ''}</Td>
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
