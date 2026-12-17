import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Hero } from '../components/Brand.tsx';
import { Stagger } from '../components/Page.tsx';
import { AreaTrend } from '../ds/charts.tsx';
import { Kpi, CountUp } from '../ds/Kpi.tsx';
import { Badge, Button, ErrorState, Panel, Progress, Skeleton, StatusDot, Unavailable, cx, rise } from '../ds/ui.tsx';
import { useMe } from '../hooks/queries.ts';
import { useRange } from '../hooks/range.tsx';
import { useTheme } from '../hooks/useTheme.tsx';
import { api } from '../lib/api.ts';
import { ago, change, compact, duration, num, pct, title, when } from '../lib/format.ts';
import { rangeLabel } from '../lib/range.ts';
import { art, themeById } from '../lib/themes.ts';

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Radhe Radhe, still awake' : h < 12 ? 'Radhe Radhe, good morning' : h < 17 ? 'Radhe Radhe, good afternoon' : 'Radhe Radhe, good evening'; };

function ModuleCard({ img, label, value, unit, hint, to, loading }: { img: string; label: string; value: number | null; unit?: string; hint?: string; to: string; loading?: boolean }) {
  const nav = useNavigate();
  return (
    <motion.button variants={rise} onClick={() => nav(to)} className="img-zoom group relative isolate min-h-[132px] overflow-hidden rounded-2xl border border-[var(--line)] text-left shadow-[var(--shadow-card)] transition hover:shadow-[var(--shadow-pop)]">
      <img src={art(img, 'sm')} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-20 size-full object-cover" />
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/30 to-black/5" />
      <span className="flex h-full min-h-[132px] flex-col justify-end p-3.5 text-white">
        <span className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-white/80">{label}<ArrowUpRight className="size-3.5 opacity-0 transition group-hover:opacity-100" /></span>
        <span className="tnum mt-1 text-2xl font-semibold leading-none">{loading || value === null ? <span className="text-white/60">{loading ? '…' : 'n/a'}</span> : <><CountUp value={value} short /> {unit ? <span className="text-xs font-normal text-white/80">{unit}</span> : null}</>}</span>
        {hint ? <span className="mt-1 text-[11px] text-white/80">{hint}</span> : null}
      </span>
    </motion.button>
  );
}

export function CommandCentre() {
  const { range } = useRange();
  const nav = useNavigate();
  const me = useMe().data;
  const { theme } = useTheme();
  const q = useQuery({ queryKey: ['command', range.from, range.to], queryFn: () => api.command(range.from, range.to) });
  const content = useQuery({ queryKey: ['content-stats'], queryFn: api.contentStats });
  const audit = useQuery({ queryKey: ['audit-recent'], queryFn: () => api.audit({}, 0, 8), enabled: !!me?.can.audit, retry: 0 });
  const d = q.data;
  const k = d?.kpi;
  const ev = d?.events;
  const pend = d?.pending;
  const totalPending = pend ? pend.storiesInReview + pend.bhaktiInReview + pend.sevaApplications + pend.sevaChanges + pend.sevaReports : 0;
  const cmp = (p: { cur: number | null; prev: number | null } | undefined) => (p ? change(p.cur, p.prev) : null);
  const spark = (key: 'installs' | 'accounts' | 'yatras') => d?.series.map((s) => s[key]);
  const name = me?.email ? me.email.split('@')[0]!.split(/[._-]/)[0]! : '';
  const st = content.data?.stories;
  const bh = content.data?.bhakti;

  return (
    <>
      <Hero img={themeById(theme).hero} tall className="mb-0">
        <div className="relative flex min-h-[300px] flex-col justify-between gap-6 p-6 pb-16 sm:p-8 sm:pb-16">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/75">Brij Command Centre</p>
              <h1 className="mt-2 max-w-xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">{greeting()}{name ? `, ${title(name)}` : ''}.</h1>
              <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-white/85">{rangeLabel(range)}{d ? ` · ${compare(d.days)} · refreshed ${ago(d.generatedAt)}` : ''}</p>
            </div>
            <Button size="sm" className="!border-white/30 !bg-white/90 !text-ink-900" icon={<RefreshCw className="size-3.5" />} onClick={() => { void q.refetch(); void content.refetch(); }} busy={q.isFetching}>Refresh</Button>
          </div>
        </div>
      </Hero>
      <div className="glass relative z-10 -mt-12 mx-3 grid sm:mx-6 grid-cols-2 gap-px overflow-hidden rounded-2xl text-[var(--text)] shadow-[var(--shadow-pop)] sm:grid-cols-4" role="group" aria-label="Live overview">
            {[
              { l: 'Accounts', v: k?.accountsTotal.cur ?? null, sub: k ? `+${num(k.newAccounts.cur)} in range` : '' },
              { l: 'Active today', v: ev?.dau ?? null, sub: ev ? `${num(ev.wau)} this week` : 'tracking not started' },
              { l: 'Waiting for you', v: q.isPending ? null : totalPending, sub: 'reviews and reports' },
              { l: 'Naam Jaap', v: k?.jaapCount.cur ?? null, sub: 'chants in range', short: true },
            ].map((x) => (
              <div key={x.l} className="bg-[var(--panel)]/60 p-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted)]">{x.l}</p>
                <p className="tnum mt-1 text-2xl font-semibold">{x.v === null ? <span className="text-[var(--muted)]" title="not measurable yet">n/a</span> : <CountUp value={x.v} short={x.short} />}</p>
                <p className="text-[11px] text-[var(--muted)]">{x.sub}</p>
              </div>
            ))}
          </div>

      {q.isError ? <div className="mt-6"><ErrorState error={q.error} onRetry={() => void q.refetch()} /></div> : (
        <Stagger className="mt-6 space-y-5">
          <section aria-label="Modules" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <ModuleCard img="path" label="Yatras" value={k?.yatrasStarted.cur ?? null} hint={k ? `${num(k.yatrasCompleted.cur)} completed` : undefined} to="/places" loading={q.isPending} />
            <ModuleCard img="manuscript" label="Stories" value={st?.total ?? null} hint={st ? `${num(st.byStatus.published ?? 0)} published` : undefined} to="/shravan" loading={content.isPending} />
            <ModuleCard img="instruments" label="Bhakti" value={bh?.total ?? null} hint={bh ? `${num(bh.byStatus.published ?? 0)} published` : undefined} to="/bhakti" loading={content.isPending} />
            <ModuleCard img="tulsi" label="Naam Jaap" value={k?.jaapCount.cur ?? null} hint="chants in range" to="/jaap" loading={q.isPending} />
            <ModuleCard img="seva" label="Seva" value={k?.sevaOrgs.cur ?? null} hint="organisations" to="/seva" loading={q.isPending} />
            <ModuleCard img="diya" label="Sankalps" value={k?.sankalpsCreated.cur ?? null} hint="created in range" to="/sankalp" loading={q.isPending} />
          </section>

          <div className="grid gap-5 xl:grid-cols-12">
            <Panel className="xl:col-span-8" title="Growth" aside={<div className="flex gap-4 text-[11px] text-[var(--muted)]"><span className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: 'var(--c1)' }} />Installs</span><span className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: 'var(--c2)' }} />Accounts</span><span className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: 'var(--c3)' }} />Yatras</span></div>}>
              {q.isPending ? <Skeleton className="h-64 w-full" /> : <AreaTrend height={260} data={d!.series} keys={[{ key: 'installs', label: 'New installs' }, { key: 'accounts', label: 'New accounts' }, { key: 'yatras', label: 'Yatras' }]} />}
              <div className="lotus-rule my-4" />
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Kpi loading={q.isPending} label="New installs" value={k?.newInstalls.cur ?? null} delta={cmp(k?.newInstalls)} spark={spark('installs')} />
                <Kpi loading={q.isPending} label="New accounts" value={k?.newAccounts.cur ?? null} delta={cmp(k?.newAccounts)} spark={spark('accounts')} />
                <Kpi loading={q.isPending} label="Yatras started" value={k?.yatrasStarted.cur ?? null} delta={cmp(k?.yatrasStarted)} spark={spark('yatras')} />
                <Kpi loading={q.isPending} label="Bhajans made" value={k?.bhajans.cur ?? null} delta={cmp(k?.bhajans)} />
              </div>
            </Panel>
            <div className="space-y-5 xl:col-span-4">
              <Panel title="Waiting for you">
                {q.isPending ? <Skeleton className="h-40 w-full" /> : (
                  <ul className="divide-y divide-[var(--line)] text-[13px]">
                    {([['Stories in review', pend?.storiesInReview, '/shravan'], ['Bhakti in review', pend?.bhaktiInReview, '/bhakti'], ['Seva applications', pend?.sevaApplications, '/moderation'], ['Seva change requests', pend?.sevaChanges, '/moderation'], ['Seva reports', pend?.sevaReports, '/moderation']] as const).map(([l, n, to]) => (
                      <li key={l}><button onClick={() => nav(to)} className="flex w-full items-center justify-between py-2.5 text-left transition hover:text-saffron-600"><span>{l}</span><Badge tone={n ? 'warn' : 'mute'}>{num(n ?? 0)}</Badge></button></li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title="Operational health">
                {q.isPending ? <Skeleton className="h-28 w-full" /> : (
                  <ul className="space-y-2.5 text-[13px]">
                    <li className="flex items-center justify-between"><span className="flex items-center gap-2"><StatusDot tone={d!.health.bhajanFailed24h ? 'warn' : 'ok'} pulse />Bhajan failures (24h)</span><b className="tnum">{num(d!.health.bhajanFailed24h)}</b></li>
                    <li className="flex items-center justify-between"><span className="flex items-center gap-2"><StatusDot tone={d!.health.bhajanStuck ? 'bad' : 'ok'} />Stuck generations</span><b className="tnum">{num(d!.health.bhajanStuck)}</b></li>
                    <li className="flex items-center justify-between text-[var(--muted)]"><span>Last device check-in</span><span>{d!.health.lastHeartbeat ? ago(d!.health.lastHeartbeat) : 'never'}</span></li>
                    <li className="flex items-center justify-between text-[var(--muted)]"><span>Last usage event</span><span>{d!.health.lastEvent ? ago(d!.health.lastEvent) : 'none yet'}</span></li>
                  </ul>
                )}
              </Panel>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-12">
            <Panel className="xl:col-span-5" title="Content publication">
              {content.isPending ? <Skeleton className="h-40 w-full" /> : st && bh ? (
                <div className="space-y-5 text-[13px]">
                  {([['Brij Shravan stories', st.total, st.byStatus, '/shravan'], ['Bhakti compositions', bh.total, bh.byStatus, '/bhakti']] as const).map(([l, t, s, to]) => (
                    <button key={l} onClick={() => nav(to)} className="block w-full text-left">
                      <div className="mb-1.5 flex justify-between"><span className="font-medium">{l}</span><span className="text-[var(--muted)]">{num(s.published ?? 0)} of {num(t)} live · {pct(s.published ?? 0, t) ?? 'n/a'}%</span></div>
                      <Progress value={pct(s.published ?? 0, t)} tone="ok" />
                      <p className="mt-1 text-[11px] text-[var(--muted)]">{num(s.review ?? 0)} in review · {num(s.draft ?? 0)} drafts</p>
                    </button>
                  ))}
                </div>
              ) : <p className="text-[13px] text-[var(--muted)]">Content summary is not available for this role.</p>}
            </Panel>
            <Panel className="xl:col-span-4" title="App activity" aside={d?.eventsSince ? <Badge tone="info">since {when(d.eventsSince).split(',')[0]}</Badge> : null}>
              {q.isPending ? <Skeleton className="h-40 w-full" /> : ev ? (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-[13px]">
                  {([['Weekly active', compact(ev.wau)], ['Monthly active', compact(ev.mau)], ['Sessions', compact(ev.sessions.cur ?? 0)], ['Story plays', compact(ev.storyPlays.cur ?? 0)], ['Places viewed', compact(ev.placesViewed.cur ?? 0)], ['Listening', duration(ev.listenSeconds.cur)]] as const).map(([l, v]) => <div key={l}><dt className="text-[var(--muted)]">{l}</dt><dd className="tnum text-lg font-semibold">{v}</dd></div>)}
                </dl>
              ) : <Unavailable what="App activity" why="No usage events have arrived yet. Tracking starts with the first app build that includes it, for people who keep Anonymous usage statistics on." />}
            </Panel>
            <Panel className="xl:col-span-3" title="Recent activity">
              {!me?.can.audit ? <p className="text-[13px] text-[var(--muted)]">The activity trail is visible to Super Admins.</p> : audit.isPending ? <Skeleton className="h-40 w-full" /> : audit.data?.items.length ? (
                <ol className="relative space-y-3.5 border-l border-[var(--line-strong)] pl-4 text-[12px]">
                  {audit.data.items.map((a) => <li key={a.id} className="relative"><span className="absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-[var(--panel)] bg-saffron-400" /><p className="font-medium">{a.action}</p><p className="text-[var(--muted)]">{a.actor.split('@')[0]} · {ago(a.created_at)}</p></li>)}
                </ol>
              ) : <p className="text-[13px] text-[var(--muted)]">No admin actions yet.</p>}
            </Panel>
          </div>
        </Stagger>
      )}
      <span className={cx('sr-only')}>{theme}</span>
    </>
  );
}
const compare = (days: number) => `compared with the previous ${days} days`;
