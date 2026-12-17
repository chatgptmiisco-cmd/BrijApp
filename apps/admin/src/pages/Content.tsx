import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { BookOpenText, Landmark, Library } from 'lucide-react';
import { Bars } from '../components/Charts.tsx';
import { Badge, Card, EmptyState, ErrorState, NotSetUp, PageHeader, Row, Skeleton, Stat, TableShell, Td, stagger, type Tone } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { title } from '../lib/format.ts';

const SS: Record<string, Tone> = { scripture: 'green', traditional: 'blue', attributed: 'amber', to_verify: 'red' };
const ST: Record<string, Tone> = { published: 'green', review: 'amber', draft: 'gray' };

export function Content() {
  const o = useQuery({ queryKey: ['overview'], queryFn: api.overview });
  const s = useQuery({ queryKey: ['stories'], queryFn: api.stories });
  const c = o.data?.content ?? null;
  const published = c?.stories.published ?? 0;
  const storyTotal = c ? Object.values(c.stories).reduce((a, b) => a + b, 0) : null;
  return (
    <>
      <PageHeader title="Content" subtitle="What the app can show: Brij stories and their review state, famous places by town, and bhakti compositions." />
      {o.isPending ? <Skeleton className="h-32" /> : o.isError ? <Card><ErrorState error={o.error} onRetry={() => void o.refetch()} /></Card> : !c ? <Card><NotSetUp what="Content" /></Card> : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="mb-6 grid gap-4 md:grid-cols-3">
          <Stat label="Stories published" value={published} hint={`of ${storyTotal ?? 0} total`} icon={<BookOpenText className="size-[18px]" />} tone="gold" />
          <Stat label="Famous places (atlas)" value={c.atlasPlaces} icon={<Landmark className="size-[18px]" />} />
          <Stat label="Bhakti compositions" value={c.bhakti} icon={<Library className="size-[18px]" />} tone="blue" />
        </motion.div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" pad={false}>
          <h2 className="p-5 pb-3 font-semibold">Brij stories: review queue</h2>
          {s.isPending ? <div className="space-y-2 p-4"><Skeleton className="h-10" /><Skeleton className="h-10" /></div> : s.isError ? <ErrorState error={s.error} onRetry={() => void s.refetch()} /> : s.data.length === 0 ? <EmptyState title="No stories" /> : (
            <TableShell head={['Story', 'Region', 'Source', 'Status', 'Reviewed']}>
              {s.data.map((r, i) => (
                <Row key={r.id} i={i}>
                  <Td className="font-medium">{r.title}</Td>
                  <Td>{r.region}</Td>
                  <Td><Badge tone={SS[r.source_status] ?? 'gray'}>{title(r.source_status)}</Badge></Td>
                  <Td><Badge tone={ST[r.status] ?? 'gray'} dot>{title(r.status)}</Badge></Td>
                  <Td className="text-ink-500">{r.reviewed_by ? `${r.reviewed_by}${r.reviewed_on ? `, ${r.reviewed_on}` : ''}` : 'not reviewed'}</Td>
                </Row>
              ))}
            </TableShell>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Famous places by town</h2>
          {c && Object.keys(c.atlasByTown).length > 0 ? <Bars height={260} data={Object.entries(c.atlasByTown).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }))} /> : <p className="text-sm text-ink-500">No places.</p>}
        </Card>
      </div>
    </>
  );
}
