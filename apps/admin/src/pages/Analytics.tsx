import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { AreaTrend, Bars, CohortGrid, Donut, FunnelChart } from '../ds/charts.tsx';
import { Kpi } from '../ds/Kpi.tsx';
import { Badge, ErrorState, Panel, Segmented, Skeleton, Unavailable } from '../ds/ui.tsx';
import { useRange } from '../hooks/range.tsx';
import { api } from '../lib/api.ts';
import { ago, change, duration, num, pct, title, when } from '../lib/format.ts';

const since = (s: string | null) => (s ? <Badge tone="info">Tracked since {when(s).split(',')[0]}</Badge> : null);
const noEvents = (what: string) => <Unavailable what={what} why="No usage events have been received yet. Tracking begins with the first app build that includes it, for people who keep Anonymous usage statistics on. History before then does not exist." />;

export function Analytics() {
  const { range } = useRange();
  const q = useQuery({ queryKey: ['analytics', range.from, range.to], queryFn: () => api.analytics(range.from, range.to) });
  const cmd = useQuery({ queryKey: ['command', range.from, range.to], queryFn: () => api.command(range.from, range.to) });
  const a = q.data;
  const ev = cmd.data?.events;
  return (
    <>
      <PageHeader module="analytics" title="Engagement" sub="Who uses the app, how often and where. Counts are devices, not people, unless stated." actions={since(a?.since ?? null)} />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <Skeleton className="h-80 w-full" /> : !a?.daily ? noEvents('Engagement analytics') : (
        <Stagger className="space-y-5">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi label="Daily active devices" value={ev?.dau ?? null} hint="yesterday and today" />
            <Kpi label="Weekly active" value={ev?.wau ?? null} />
            <Kpi label="Monthly active" value={ev?.mau ?? null} />
            <Kpi label="Stickiness (DAU/MAU)" value={ev && ev.mau > 0 ? pct(ev.dau, ev.mau) : null} format={(n) => `${n}%`} unavailable="needs monthly active devices" />
            <Kpi label="Sessions" value={a.sessions?.count ?? null} delta={ev ? change(ev.sessions.cur, ev.sessions.prev) : null} />
            <Kpi label="Avg session" value={a.sessions?.avgSeconds ?? null} format={duration} />
            <Kpi label="Sessions per device" value={a.sessions?.perInstall ?? null} format={(n) => n.toFixed(1)} />
            <Kpi label="Story listening" value={ev?.listenSeconds.cur ?? null} format={duration} delta={ev ? change(ev.listenSeconds.cur, ev.listenSeconds.prev) : null} />
          </section>
          <Panel title="Active devices and sessions per day">
            <AreaTrend data={a.daily} keys={[{ key: 'active', label: 'Active devices' }, { key: 'sessions', label: 'Sessions' }, { key: 'newInstalls', label: 'New installs' }]} />
          </Panel>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Most viewed screens">{a.topScreens?.length ? <Bars data={a.topScreens.slice(0, 10).map((s) => ({ name: s.screen, value: s.views }))} height={Math.max(160, Math.min(10, a.topScreens.length) * 28)} /> : <p className="text-[13px] text-[var(--muted)]">No screen views in this range.</p>}</Panel>
            <Panel title="Feature adoption" aside={<span className="text-[11px] text-[var(--muted)]">share of active devices</span>}>
              {a.features?.length ? <ul className="space-y-2 text-[13px]">{a.features.map((f) => <li key={f.module} className="flex items-center justify-between"><span>{title(f.module)}</span><span className="tnum text-[var(--muted)]">{num(f.installs)} devices · {f.adoption === null ? 'n/a' : `${f.adoption}%`}</span></li>)}</ul> : <p className="text-[13px] text-[var(--muted)]">No feature events in this range.</p>}
            </Panel>
            <Panel title="Common journeys" aside={<span className="text-[11px] text-[var(--muted)]">screen to next screen</span>}>
              {a.journeys?.length ? <ul className="space-y-1.5 text-[13px]">{a.journeys.slice(0, 10).map((j, i) => <li key={i} className="flex items-center justify-between gap-3"><span className="truncate">{j.a} → {j.b}</span><span className="tnum text-[var(--muted)]">{num(j.n)}</span></li>)}</ul> : <p className="text-[13px] text-[var(--muted)]">Not enough screen views yet.</p>}
            </Panel>
            <Panel title="Devices & app versions">
              {a.installsByPlatform?.length ? <div className="flex flex-wrap items-center gap-6"><Donut data={a.installsByPlatform.map((p) => ({ name: p.platform, value: p.n }))} /><ul className="text-[13px] space-y-1">{(a.platforms ?? []).slice(0, 8).map((p, i) => <li key={i}>{p.platform} {p.app_version} <span className="text-[var(--muted)]">· {num(p.installs)}</span></li>)}</ul></div> : <p className="text-[13px] text-[var(--muted)]">No devices have checked in.</p>}
            </Panel>
          </div>
        </Stagger>
      )}
    </>
  );
}

export function RetentionPage() {
  const q = useQuery({ queryKey: ['retention'], queryFn: api.retention });
  const r = q.data;
  const at = (d: number) => r?.points?.find((p) => p.day === d);
  return (
    <>
      <PageHeader module="analytics" title="Retention" sub="Share of new devices that come back on day 1, 7 and 30, and weekly cohorts." actions={since(r?.since ?? null)} />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <Skeleton className="h-80 w-full" /> : !r?.points ? noEvents('Retention') : (
        <Stagger className="space-y-5">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[1, 7, 30].map((d) => { const p = at(d); return <Kpi key={d} label={`Day ${d} retention`} value={p && p.cohort > 0 ? pct(p.retained, p.cohort) : null} format={(n) => `${n}%`} hint={p ? `${num(p.retained)} of ${num(p.cohort)} devices` : undefined} unavailable={`no device is ${d}+ days old yet`} />; })}
            <Kpi label="Inactive 14+ days" value={r.inactive14d ?? null} />
            <Kpi label="Returning (7d)" value={r.returning7d ?? null} />
            <Kpi label="New (7d)" value={r.new7d ?? null} />
          </section>
          <Panel title="Weekly cohorts" aside={<span className="text-[11px] text-[var(--muted)]">columns are weeks after first open</span>}>{r.cohorts?.length ? <CohortGrid rows={r.cohorts} /> : <p className="text-[13px] text-[var(--muted)]">No cohort is complete yet.</p>}</Panel>
          <Panel title="Features and coming back">{r.featureRetention?.length ? <ul className="space-y-2 text-[13px]">{r.featureRetention.map((f) => <li key={f.module} className="flex justify-between"><span>{title(f.module)}</span><span className="tnum text-[var(--muted)]">{num(f.returned)} of {num(f.prior)} came back ({pct(f.returned, f.prior) ?? 'n/a'}%)</span></li>)}</ul> : <p className="text-[13px] text-[var(--muted)]">No data yet.</p>}</Panel>
        </Stagger>
      )}
    </>
  );
}

export function FunnelsPage() {
  const { range } = useRange();
  const list = useQuery({ queryKey: ['funnels'], queryFn: api.funnels });
  const [key, setKey] = useState('');
  const k = key || list.data?.[0]?.key || '';
  const f = useQuery({ queryKey: ['funnel', k, range.from, range.to], queryFn: () => api.funnel(k, range.from, range.to), enabled: !!k });
  return (
    <>
      <PageHeader module="analytics" title="Funnels" sub="Where people drop off. Each step counts devices that reached it, in order." />
      {list.isError ? <ErrorState error={list.error} onRetry={() => void list.refetch()} /> : (
        <div className="space-y-4">
          {list.data ? <Segmented label="Funnel" value={k} onChange={setKey} options={list.data.map((x) => ({ value: x.key, label: x.label }))} /> : <Skeleton className="h-8 w-80" />}
          <Panel title={f.data?.label ?? 'Funnel'}>
            {f.isPending ? <Skeleton className="h-56 w-full" /> : f.isError ? <ErrorState error={f.error} onRetry={() => void f.refetch()} /> : f.data.steps[0]?.count ? <FunnelChart steps={f.data.steps} /> : noEvents('This funnel')}
          </Panel>
        </div>
      )}
    </>
  );
}

export function CoveragePage() {
  const q = useQuery({ queryKey: ['coverage'], queryFn: api.coverage });
  return (
    <>
      <PageHeader module="analytics" title="Tracking coverage" sub="Every event the app may send, how much has arrived, and what is still not tracked." />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <Skeleton className="h-80 w-full" /> : (
        <Panel pad={false}>
          <div className="overflow-x-auto"><table className="w-full text-[13px]"><thead><tr className="border-b border-[var(--line)] text-left text-[11px] uppercase tracking-wide text-[var(--muted)]"><th className="p-3">Event</th><th>Module</th><th>Properties</th><th className="text-right">Received</th><th className="pr-3 text-right">Last seen</th></tr></thead>
            <tbody>{q.data.events.map((e) => (
              <tr key={e.name} className="border-b border-[var(--line)] last:border-0">
                <td className="p-3"><p className="font-mono text-xs font-medium">{e.name}</p><p className="text-[11px] text-[var(--muted)]">{e.description}</p></td>
                <td>{title(e.module)}</td><td className="text-[11px] text-[var(--muted)]">{e.allowed_keys.join(', ') || 'none'}</td>
                <td className="tnum text-right">{e.total ? num(e.total) : <Badge tone="warn">not yet</Badge>}</td>
                <td className="pr-3 text-right text-[var(--muted)]">{e.last_at ? ago(e.last_at) : '-'}</td>
              </tr>))}</tbody></table></div>
        </Panel>
      )}
      <Panel className="mt-5" title="Measured without usage events">
        <p className="text-[13px] text-[var(--muted)]">Accounts, yatras, sankalps, bhajans, seva records and push tokens are read from their own tables, so those numbers are complete and cover history. Yatra Passport, Parivar and Naam Jaap listening detail live only on phones and appear here only through the events above.</p>
      </Panel>
    </>
  );
}
