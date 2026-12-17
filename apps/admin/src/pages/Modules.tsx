import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { AreaTrend, Bars, ColumnTrend, Donut, useTone } from '../ds/charts.tsx';
import { DataTable, type Column } from '../ds/DataTable.tsx';
import { Kpi } from '../ds/Kpi.tsx';
import { Badge, ErrorState, Panel, Progress, Select, Skeleton, Unavailable } from '../ds/ui.tsx';
import { usePaged } from '../hooks/queries.ts';
import { useRange } from '../hooks/range.tsx';
import { api } from '../lib/api.ts';
import { ago, duration, num, pct, rupees, title } from '../lib/format.ts';
import type { JobRow } from '../lib/types.ts';

const none = (t: string) => <p className="text-[13px] text-[var(--muted)]">{t}</p>;

function eventModule(name: string, what: string, nothing: ReactNode) {
  return function Block() {
    const { range } = useRange();
    const c = useQuery({ queryKey: ['command', range.from, range.to], queryFn: () => api.command(range.from, range.to) });
    const cov = useQuery({ queryKey: ['coverage'], queryFn: api.coverage });
    const evs = (cov.data?.events ?? []).filter((e) => e.module === name);
    const f = c.data?.events?.features.find((x) => x.module === name);
    return (
      <Stagger className="space-y-5">
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi loading={c.isPending} label="Events in range" value={c.data?.events ? (f?.n ?? 0) : null} unavailable="no usage events received yet" />
          <Kpi loading={c.isPending} label="Devices using it" value={c.data?.events ? (f?.installs ?? 0) : null} unavailable="no usage events received yet" />
        </section>
        <Panel title="What is tracked">
          {cov.isPending ? <Skeleton className="h-20 w-full" /> : evs.length ? <ul className="space-y-1.5 text-[13px]">{evs.map((e) => <li key={e.name} className="flex justify-between gap-3"><span><span className="font-mono text-xs">{e.name}</span> <span className="text-[var(--muted)]">{e.description}</span></span><span className="tnum text-[var(--muted)]">{e.total ? num(e.total) : 'not yet'}</span></li>)}</ul> : none(`${what} sends no usage events yet.`)}
        </Panel>
        <Unavailable what={`${what} history`} why={nothing as string} />
      </Stagger>
    );
  };
}

const ParivarBlock = eventModule('parivar', 'Mera Braj Parivar', 'Everything in Parivar is stored on the person’s phone and is never uploaded, so there are no member, circle or post counts. Only anonymous usage events (such as tab views) can be measured, and only after tracking starts.');
const PassportBlock = eventModule('passport', 'Yatra Passport', 'Stamps are stored on the person’s phone and are not uploaded. Only anonymous “stamp collected” events can be counted, and only from when tracking started. Per-person progress is not available by design.');
export const Parivar = () => (<><PageHeader module="parivar" title="Mera Braj Parivar" sub="Usage only. Content stays on phones." /><ParivarBlock /></>);
export const Passport = () => (<><PageHeader module="passport" title="Yatra Passport" sub="Usage only. Stamps stay on phones." /><PassportBlock /></>);

export function Sankalp() {
  const { range } = useRange();
  const q = useQuery({ queryKey: ['sankalp', range.from, range.to], queryFn: () => api.sankalp(range.from, range.to) });
  const s = q.data;
  return (
    <>
      <PageHeader module="sankalp" title="Mera Sankalp" sub="Counts only. Sankalp titles and notes are private and never shown here." />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <Stagger className="space-y-5">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi loading={q.isPending} label="Sankalps" value={s?.definitions ?? null} />
            <Kpi loading={q.isPending} label="People with a sankalp" value={s?.people ?? null} />
            <Kpi loading={q.isPending} label="Active" value={s?.byStatus.active ?? 0} />
            <Kpi loading={q.isPending} label="Completed" value={s?.byStatus.completed ?? 0} />
          </section>
          <Panel title="Created and progress per day">{s ? <AreaTrend data={s.daily} keys={[{ key: 'created', label: 'Created' }, { key: 'progress', label: 'Progress entries' }]} /> : <Skeleton className="h-56 w-full" />}</Panel>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="By kind">{s?.byKind.length ? <div className="flex items-center gap-6"><Donut data={s.byKind.map((k) => ({ name: title(k.kind), value: k.n }))} /><ul className="text-[13px]">{s.byKind.map((k) => <li key={k.kind}>{title(k.kind)} <span className="text-[var(--muted)]">· {num(k.n)}</span></li>)}</ul></div> : none('No sankalps yet.')}</Panel>
            <Panel title="By cadence">{s?.byCadence.length ? <Bars data={s.byCadence.map((k) => ({ name: title(k.cadence), value: k.n }))} /> : none('No sankalps yet.')}</Panel>
          </div>
        </Stagger>
      )}
    </>
  );
}

const JaapEv = eventModule('jaap', 'Naam Jaap', 'Counts above come from synced sankalp progress. Listening and mala detail stay on phones and are not uploaded; only anonymous session events can be measured, from when tracking started.');
export function Jaap() {
  const { range } = useRange();
  const q = useQuery({ queryKey: ['sankalp', range.from, range.to], queryFn: () => api.sankalp(range.from, range.to) });
  const j = q.data?.jaap;
  return (
    <>
      <PageHeader module="jaap" title="Naam Jaap" sub="Chant counts from synced sankalps, and streak health." />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <Stagger className="mb-5 space-y-5">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi loading={q.isPending} label="Jaap sankalps" value={j?.definitions ?? null} />
            <Kpi loading={q.isPending} label="People chanting" value={j?.people ?? null} />
            <Kpi loading={q.isPending} label="Total chants" value={j?.total ?? null} short />
            <Kpi loading={q.isPending} label="Sessions (events)" value={q.data && q.data.sessions > 0 ? q.data.sessions : null} unavailable="no jaap session events yet" />
          </section>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Chants per day">{q.data ? <ColumnTrend data={q.data.daily} dataKey="jaap" label="Chants per day" /> : <Skeleton className="h-40 w-full" />}</Panel>
            <Panel title="Current streaks (people)">{j?.streaks.length ? <Bars data={j.streaks.map((s) => ({ name: s.bucket, value: s.people }))} /> : none('No streaks yet.')}</Panel>
          </div>
        </Stagger>
      )}
      <JaapEv />
    </>
  );
}

export function Bhajan() {
  const bad = useTone('bad');
  const { range } = useRange();
  const [status, setStatus] = useState('');
  const q = useQuery({ queryKey: ['bhajan', range.from, range.to], queryFn: () => api.bhajanStats(range.from, range.to) });
  const jobs = usePaged<JobRow>(['jobs', status], (c) => api.jobs(status, c), { refetchMs: 30_000 });
  const s = q.data;
  const cols: Column<JobRow>[] = [
    { key: 'mode', header: 'Mode', cell: (r) => title(r.mode), csv: (r) => r.mode },
    { key: 'status', header: 'Status', cell: (r) => <Badge tone={r.status === 'completed' ? 'ok' : r.status === 'failed' ? 'bad' : 'warn'} dot>{title(r.status)}</Badge>, csv: (r) => r.status },
    { key: 'provider', header: 'Provider', cell: (r) => r.provider ?? '-', csv: (r) => r.provider },
    { key: 'err', header: 'Error', cell: (r) => (r.error_category ? title(r.error_category) : '-'), csv: (r) => r.error_category },
    { key: 'retry', header: 'Retries', align: 'right', cell: (r) => r.retry_count, csv: (r) => r.retry_count },
    { key: 'cost', header: 'Cost', align: 'right', cell: (r) => rupees(r.actual_cost_paise ?? r.estimated_cost_paise), csv: (r) => r.actual_cost_paise },
    { key: 'took', header: 'Took', align: 'right', cell: (r) => (r.started_at && r.completed_at ? duration((Date.parse(r.completed_at) - Date.parse(r.started_at)) / 1000) : '-'), csv: (r) => r.completed_at },
    { key: 'at', header: 'Created', cell: (r) => ago(r.created_at), csv: (r) => r.created_at },
  ];
  return (
    <>
      <PageHeader module="bhajan" title="Mera Bhajan" sub="Monitoring only: volume, failures and cost. Recordings and lyrics are never shown." />
      <Stagger className="mb-5 space-y-5">
        <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi loading={q.isPending} label="Generation jobs" value={s?.jobs ?? null} />
          <Kpi loading={q.isPending} label="Completed" value={s?.completed ?? null} hint={s ? `${pct(s.completed, s.jobs) ?? 'n/a'}% success` : undefined} />
          <Kpi loading={q.isPending} label="Failed" value={s?.failed ?? null} />
          <Kpi loading={q.isPending} label="Avg time" value={s?.avgSeconds ?? null} format={duration} unavailable="no completed jobs" />
          <Kpi loading={q.isPending} label="Estimated cost" value={s ? s.costPaise : null} format={(n) => rupees(n)} />
        </section>
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Jobs per day">{s ? <AreaTrend data={s.daily} keys={[{ key: 'jobs', label: 'Jobs' }, { key: 'failed', label: 'Failed', color: bad }]} /> : <Skeleton className="h-56 w-full" />}</Panel>
          <Panel title="Failure reasons">{s?.errors.length ? <Bars data={s.errors.map((e) => ({ name: title(e.category), value: e.n }))} /> : none('No failures in this range.')}</Panel>
        </div>
      </Stagger>
      <Panel pad={false} title={<span className="block p-0">Recent jobs</span>} aside={<Select label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'Any status' }, { value: 'completed', label: 'Completed' }, { value: 'failed', label: 'Failed' }, { value: 'running', label: 'Running' }, { value: 'queued', label: 'Queued' }]} />}>
        <DataTable id="jobs" columns={cols} rows={jobs.rows} total={jobs.total} loading={jobs.loading} error={jobs.error} onRetry={jobs.refetch} hasMore={!!jobs.hasMore} loadingMore={jobs.loadingMore} onLoadMore={jobs.loadMore} rowKey={(r) => r.id} exportName="bhajan-jobs" />
      </Panel>
    </>
  );
}

export function Seva() {
  const q = useQuery({ queryKey: ['seva'], queryFn: api.seva });
  const s = q.data;
  const c = s?.completeness;
  return (
    <>
      <PageHeader module="seva" title="My Seva" sub="Organisations people contact directly. There is no donation flow, so no money is handled here." />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <Stagger className="space-y-5">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Kpi loading={q.isPending} label="Organisations" value={s?.orgs ?? null} />
            <Kpi loading={q.isPending} label="Listed or verified" value={s ? (s.byStatus.listed ?? 0) + (s.byStatus.verified ?? 0) : null} />
            <Kpi loading={q.isPending} label="Applications waiting" value={s?.queue.applications ?? null} />
            <Kpi loading={q.isPending} label="Change requests" value={s?.queue.changes ?? null} />
            <Kpi loading={q.isPending} label="Open reports" value={s?.queue.reports ?? null} />
          </section>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Profile completeness">{c ? <ul className="space-y-2.5 text-[13px]">{([['Phone', c.phone], ['Website', c.website], ['Description', c.description], ['Photos', c.photos], ['Coordinates', c.coordinates], ['Registration', c.registration]] as const).map(([l, n]) => <li key={l}><div className="mb-1 flex justify-between"><span>{l}</span><span className="text-[var(--muted)]">{n}/{c.denominator}</span></div><Progress value={pct(n, c.denominator)} tone={(pct(n, c.denominator) ?? 0) >= 80 ? 'ok' : 'warn'} /></li>)}</ul> : <Skeleton className="h-40 w-full" />}</Panel>
            <Panel title="Contact interactions" aside={<span className="text-[11px] text-[var(--muted)]">from usage events</span>}>{s?.interactions.length ? <ul className="space-y-1.5 text-[13px]">{s.interactions.map((i, k) => <li key={k} className="flex justify-between"><span>{title(i.name)} · {i.channel}</span><span className="tnum text-[var(--muted)]">{num(i.n)}</span></li>)}</ul> : none('No contact events recorded yet.')}</Panel>
            <Panel title="Most viewed">{s?.topViewed.length ? <Bars data={s.topViewed.map((t) => ({ name: t.name, value: t.views }))} /> : none('No views recorded yet.')}</Panel>
            <Panel title="By state">{s?.byState.length ? <Bars data={s.byState.slice(0, 8).map((t) => ({ name: t.state, value: t.n }))} /> : null}</Panel>
          </div>
        </Stagger>
      )}
    </>
  );
}
