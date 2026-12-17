import { useInfiniteQuery } from '@tanstack/react-query';
import { Smartphone } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Row, Segmented, Skeleton, TableShell, Td, type Tone } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { ago, num, shortId, title } from '../lib/format.ts';

const STATUS_TONE: Record<string, Tone> = { live: 'green', used_today: 'green', used_this_week: 'blue', idle: 'amber', silent_30_days: 'gray', uninstalled: 'red' };
const STATUSES = [{ value: '', label: 'All' }, { value: 'live', label: 'Live' }, { value: 'used_today', label: 'Today' }, { value: 'used_this_week', label: 'This week' }, { value: 'idle', label: 'Idle' }, { value: 'uninstalled', label: 'Uninstalled' }] as const;
const ENVS = [{ value: '', label: 'All builds' }, { value: 'production', label: 'Production' }, { value: 'staging', label: 'Staging' }, { value: 'dev', label: 'Dev' }] as const;

export function Installs() {
  const [status, setStatus] = useState<string>('');
  const [env, setEnv] = useState<string>('');
  const q = useInfiniteQuery({
    queryKey: ['installs', status, env],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.installs({ status: status || undefined, env: env || undefined }, pageParam),
    getNextPageParam: (p) => p.next,
    refetchInterval: 60_000,
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  const total = q.data?.pages[0]?.total ?? 0;
  return (
    <>
      <PageHeader title="Installs" subtitle="Phones that have reported in through the app's anonymous heartbeat. Random install ids only: no names, locations or push tokens." />
      <div className="mb-4 flex flex-wrap gap-3">
        <Segmented label="Status" value={status} onChange={setStatus} options={STATUSES} />
        <Segmented label="Build" value={env} onChange={setEnv} options={ENVS} />
      </div>
      <Card pad={false}>
        {q.isPending ? <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
          : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          : rows.length === 0 ? <EmptyState icon={<Smartphone className="size-6" />} title="No installs match" body="Installs appear here after a phone running the app sends its first heartbeat." />
          : (
            <>
              <TableShell head={['Install', 'Platform', 'Build', 'Version', 'Status', 'Last seen', 'First seen', 'Beats']}>
                {rows.map((r, i) => (
                  <Row key={r.install_id} i={i}>
                    <Td className="font-mono text-xs">{shortId(r.install_id)}</Td>
                    <Td>{title(r.platform)}{r.os_version ? <span className="ml-1 text-xs text-ink-400">{r.os_version}</span> : null}</Td>
                    <Td><Badge tone={r.app_env === 'production' ? 'maroon' : 'gray'}>{r.app_env}</Badge></Td>
                    <Td className="tabular-nums">{r.app_version}</Td>
                    <Td><Badge tone={STATUS_TONE[r.status] ?? 'gray'} dot>{title(r.status)}</Badge></Td>
                    <Td className="text-ink-500">{ago(r.last_seen_at)}</Td>
                    <Td className="text-ink-500">{ago(r.first_seen_at)}</Td>
                    <Td className="tabular-nums">{num(r.beats)}</Td>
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
