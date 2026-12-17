import { useQuery } from '@tanstack/react-query';
import { Activity, BookOpenText, Footprints, HandHeart, Headphones, Mic2, RefreshCw, Sparkles, Target, UserPlus, Users } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { AreaTrend } from '../ds/charts.tsx';
import { Kpi } from '../ds/Kpi.tsx';
import { Badge, Button, ErrorState, Panel, Skeleton, StatusDot, Unavailable } from '../ds/ui.tsx';
import { useRange } from '../hooks/range.tsx';
import { api } from '../lib/api.ts';
import { ago, change, compact, duration, num, title, when } from '../lib/format.ts';
import { rangeLabel } from '../lib/range.ts';

export function CommandCentre() {
  const { range } = useRange();
  const nav = useNavigate();
  const q = useQuery({ queryKey: ['command', range.from, range.to], queryFn: () => api.command(range.from, range.to) });
  const d = q.data;
  const k = d?.kpi;
  const cmp = (p: { cur: number | null; prev: number | null } | undefined) => (p ? change(p.cur, p.prev) : null);
  const spark = (key: 'installs' | 'accounts' | 'yatras') => d?.series.map((s) => s[key]);
  const ev = d?.events;
  const pend = d?.pending;
  const totalPending = pend ? pend.storiesInReview + pend.bhaktiInReview + pend.sevaApplications + pend.sevaChanges + pend.sevaReports : 0;
  return (
    <>
      <PageHeader title="Command Centre" sub={<>{rangeLabel(range)} · compared with the previous {d?.days ?? '…'} days{d ? ` · refreshed ${ago(d.generatedAt)}` : ''}</>} actions={<Button size="sm" icon={<RefreshCw className="size-3.5" />} onClick={() => void q.refetch()} busy={q.isFetching}>Refresh</Button>} />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <Stagger className="space-y-5">
          <section aria-label="Growth and usage" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Kpi loading={q.isPending} label="Accounts" value={k?.accountsTotal.cur ?? null} hint="all time" icon={<Users className="size-4" />} onClick={() => nav('/users')} />
            <Kpi loading={q.isPending} label="New accounts" value={k?.newAccounts.cur ?? null} delta={cmp(k?.newAccounts)} spark={spark('accounts')} icon={<UserPlus className="size-4" />} />
            <Kpi loading={q.isPending} label="New installs" value={k?.newInstalls.cur ?? null} delta={cmp(k?.newInstalls)} spark={spark('installs')} hint="first open on a device" icon={<Activity className="size-4" />} />
            <Kpi loading={q.isPending} label="Yatras started" value={k?.yatrasStarted.cur ?? null} delta={cmp(k?.yatrasStarted)} spark={spark('yatras')} icon={<Footprints className="size-4" />} />
            <Kpi loading={q.isPending} label="Yatras completed" value={k?.yatrasCompleted.cur ?? null} delta={cmp(k?.yatrasCompleted)} icon={<Footprints className="size-4" />} />
            <Kpi loading={q.isPending} label="Bhajans made" value={k?.bhajans.cur ?? null} delta={cmp(k?.bhajans)} icon={<Mic2 className="size-4" />} onClick={() => nav('/bhajan')} />
            <Kpi loading={q.isPending} label="Sankalps created" value={k?.sankalpsCreated.cur ?? null} delta={cmp(k?.sankalpsCreated)} icon={<Target className="size-4" />} onClick={() => nav('/sankalp')} />
            <Kpi loading={q.isPending} label="Naam Jaap counted" value={k?.jaapCount.cur ?? null} delta={cmp(k?.jaapCount)} short icon={<Sparkles className="size-4" />} onClick={() => nav('/jaap')} />
            <Kpi loading={q.isPending} label="Seva organisations" value={k?.sevaOrgs.cur ?? null} hint="listed and live" icon={<HandHeart className="size-4" />} onClick={() => nav('/seva')} />
            <Kpi loading={q.isPending} label="Needs a decision" value={q.isPending ? null : totalPending} hint="reviews and reports waiting" icon={<BookOpenText className="size-4" />} onClick={() => nav('/moderation')} />
          </section>

          <Panel title="Activity in the app" aside={d?.eventsSince ? <Badge tone="info">Tracked since {when(d.eventsSince).split(',')[0]}</Badge> : null}>
            {q.isPending ? <Skeleton className="h-24 w-full" /> : ev ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
                {([['Daily active', ev.dau], ['Weekly active', ev.wau], ['Monthly active', ev.mau], ['Sessions', ev.sessions.cur], ['Story plays', ev.storyPlays.cur], ['Places viewed', ev.placesViewed.cur], ['Listening', ev.listenSeconds.cur]] as const).map(([l, v]) => (
                  <div key={l}><p className="text-xs text-[var(--muted)]">{l}</p><p className="tnum mt-1 text-xl font-semibold">{l === 'Listening' ? duration(v) : compact(v ?? 0)}</p></div>
                ))}
              </div>
            ) : <Unavailable what="App activity (active users, sessions, plays)" why="No usage events have reached the server yet. Tracking starts when people use an app build that includes it with Anonymous usage statistics switched on. Nothing before that date can be recovered." />}
          </Panel>

          <div className="grid gap-5 xl:grid-cols-3">
            <Panel className="xl:col-span-2" title="Growth over time">
              {q.isPending ? <Skeleton className="h-56 w-full" /> : <AreaTrend data={d!.series} keys={[{ key: 'installs', label: 'New installs' }, { key: 'accounts', label: 'New accounts' }, { key: 'yatras', label: 'Yatras' }]} />}
            </Panel>
            <Panel title="Waiting for you">
              {q.isPending ? <Skeleton className="h-40 w-full" /> : (
                <ul className="divide-y divide-[var(--line)] text-[13px]">
                  {([['Stories in review', pend?.storiesInReview, '/shravan'], ['Bhakti in review', pend?.bhaktiInReview, '/bhakti'], ['Seva applications', pend?.sevaApplications, '/moderation'], ['Seva change requests', pend?.sevaChanges, '/moderation'], ['Seva reports', pend?.sevaReports, '/moderation']] as const).map(([l, n, to]) => (
                    <li key={l}><button onClick={() => nav(to)} className="flex w-full items-center justify-between py-2.5 text-left hover:text-saffron-600"><span>{l}</span><Badge tone={n ? 'warn' : 'mute'}>{num(n ?? 0)}</Badge></button></li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Feature use" aside={<span className="text-[11px] text-[var(--muted)]">from usage events</span>}>
              {q.isPending ? <Skeleton className="h-32 w-full" /> : ev?.features.length ? (
                <ul className="space-y-2 text-[13px]">{ev.features.map((f) => (
                  <li key={f.module} className="flex items-center justify-between"><span className="flex items-center gap-2"><Headphones className="size-3.5 text-[var(--muted)]" />{title(f.module)}</span><span className="tnum text-[var(--muted)]">{num(f.n)} events · {num(f.installs)} devices</span></li>
                ))}</ul>
              ) : <p className="text-[13px] text-[var(--muted)]">No feature events in this range.</p>}
            </Panel>
            <Panel title="Platform health">
              {q.isPending ? <Skeleton className="h-32 w-full" /> : (
                <ul className="space-y-2.5 text-[13px]">
                  <li className="flex items-center justify-between"><span className="flex items-center gap-2"><StatusDot tone={d!.health.bhajanFailed24h ? 'warn' : 'ok'} />Bhajan generations failed (24h)</span><b className="tnum">{num(d!.health.bhajanFailed24h)}</b></li>
                  <li className="flex items-center justify-between"><span className="flex items-center gap-2"><StatusDot tone={d!.health.bhajanStuck ? 'bad' : 'ok'} />Generations stuck</span><b className="tnum">{num(d!.health.bhajanStuck)}</b></li>
                  <li className="flex items-center justify-between"><span>Last device check-in</span><span className="text-[var(--muted)]">{d!.health.lastHeartbeat ? ago(d!.health.lastHeartbeat) : 'never'}</span></li>
                  <li className="flex items-center justify-between"><span>Last usage event</span><span className="text-[var(--muted)]">{d!.health.lastEvent ? ago(d!.health.lastEvent) : 'none yet'}</span></li>
                </ul>
              )}
            </Panel>
          </div>
        </Stagger>
      )}
    </>
  );
}
