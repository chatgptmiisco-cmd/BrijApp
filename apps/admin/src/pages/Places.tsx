import { useQuery } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { Bars } from '../ds/charts.tsx';
import { DataTable, type Column } from '../ds/DataTable.tsx';
import { Kpi } from '../ds/Kpi.tsx';
import { Badge, Panel, Select, SearchInput, useDebounced } from '../ds/ui.tsx';
import { usePaged } from '../hooks/queries.ts';
import { api } from '../lib/api.ts';
import { num, pct, title, when } from '../lib/format.ts';
import type { PlaceRow } from '../lib/types.ts';

const Tick = ({ on }: { on: boolean }) => (on ? <Check className="size-4 text-ok" aria-label="yes" /> : <X className="size-4 text-bad" aria-label="missing" />);
const ISSUES = [{ value: '', label: 'Any issue' }, { value: 'no_photo', label: 'No photo' }, { value: 'no_timings', label: 'No timings' }, { value: 'no_hindi', label: 'No Hindi' }, { value: 'no_gujarati', label: 'No Gujarati' }, { value: 'no_profile', label: 'No profile' }, { value: 'duplicate_name', label: 'Possible duplicate' }, { value: 'no_coordinates', label: 'No coordinates' }];

export function Places() {
  const qual = useQuery({ queryKey: ['places-quality'], queryFn: api.placesQuality });
  const [qs, setQs] = useState('');
  const [town, setTown] = useState('');
  const [issue, setIssue] = useState('');
  const dq = useDebounced(qs);
  const p = usePaged<PlaceRow>(['places', dq, town, issue], (c) => api.places({ q: dq, town, issue }, c));
  const z = qual.data;
  const cols: Column<PlaceRow>[] = [
    { key: 'label', header: 'Place', cell: (r) => <span className="font-medium">{r.label}</span>, csv: (r) => r.label },
    { key: 'town', header: 'Town', cell: (r) => r.town ?? '-', csv: (r) => r.town },
    { key: 'grp', header: 'Group', cell: (r) => title(r.grp), csv: (r) => r.grp },
    { key: 'photo', header: 'Photo', cell: (r) => <Tick on={r.has_photo} />, csv: (r) => r.has_photo },
    { key: 'timings', header: 'Timings', cell: (r) => <Tick on={r.has_timings} />, csv: (r) => r.has_timings },
    { key: 'hi', header: 'Hindi', cell: (r) => <Tick on={r.has_hi} />, csv: (r) => r.has_hi },
    { key: 'gu', header: 'Gujarati', cell: (r) => <Tick on={r.has_gu} />, csv: (r) => r.has_gu },
    { key: 'issues', header: 'Issues', cell: (r) => (r.issues.length ? <Badge tone="warn">{r.issues.length}</Badge> : <Badge tone="ok">clean</Badge>), csv: (r) => r.issues.join('; ') },
  ];
  return (
    <>
      <PageHeader module="yatra" title="Yatra & Places" sub={<>The curated Braj atlas, as the app reads it. {z?.lastLoaded ? `Last loaded ${when(z.lastLoaded)}.` : ''} Places are managed through the atlas pipeline, so this page is read-only.</>} />
      <Stagger className="mb-5 space-y-5">
        <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi loading={qual.isPending} label="Places" value={z?.total ?? null} />
          <Kpi loading={qual.isPending} label="With photo" value={z ? pct(z.withPhoto, z.total) : null} format={(n) => `${n}%`} />
          <Kpi loading={qual.isPending} label="With timings" value={z ? pct(z.withTimings, z.total) : null} format={(n) => `${n}%`} />
          <Kpi loading={qual.isPending} label="In Hindi" value={z ? pct(z.withHindi, z.total) : null} format={(n) => `${n}%`} />
          <Kpi loading={qual.isPending} label="In Gujarati" value={z ? pct(z.withGujarati, z.total) : null} format={(n) => `${n}%`} />
        </section>
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Places per town">{z ? <Bars data={z.byTown.slice(0, 10).map((t) => ({ name: t.town, value: t.n }))} height={Math.max(160, Math.min(10, z.byTown.length) * 26)} /> : null}</Panel>
          <Panel title="Most viewed in the app">{z?.topViewed.length ? <ul className="space-y-1.5 text-[13px]">{z.topViewed.map((t) => <li key={t.id} className="flex justify-between"><span>{t.label}</span><span className="tnum text-[var(--muted)]">{num(t.views)} views · {num(t.installs)} devices</span></li>)}</ul> : <p className="text-[13px] text-[var(--muted)]">No place views recorded yet. Views are counted once the app sends usage events.</p>}{z?.duplicates.length ? <div className="mt-4 border-t border-[var(--line)] pt-3 text-[12px]"><b>Possible duplicates:</b> {z.duplicates.map((d) => `${d.name} (${d.n})`).join(', ')}</div> : null}</Panel>
        </div>
      </Stagger>
      <Panel pad={false}>
        <div className="flex flex-wrap gap-2 border-b border-[var(--line)] p-3">
          <SearchInput className="w-56" value={qs} onChange={setQs} placeholder="Search places" />
          <Select label="Town" value={town} onChange={setTown} options={[{ value: '', label: 'Any town' }, ...(z?.byTown ?? []).map((t) => ({ value: t.town, label: t.town }))]} />
          <Select label="Issue" value={issue} onChange={setIssue} options={ISSUES} />
        </div>
        <DataTable id="places" columns={cols} rows={p.rows} total={p.total} loading={p.loading} error={p.error} onRetry={p.refetch} hasMore={!!p.hasMore} loadingMore={p.loadingMore} onLoadMore={p.loadMore} rowKey={(r) => r.id} exportName="places" />
      </Panel>
    </>
  );
}
