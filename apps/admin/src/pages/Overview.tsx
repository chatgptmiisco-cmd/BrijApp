import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Activity, Bell, Footprints, Mic2, RefreshCw, Smartphone, Users } from 'lucide-react';
import { Donut, Bars, Trend } from '../components/Charts.tsx';
import { Button, Card, ErrorState, NotSetUp, PageHeader, Skeleton, Stat, stagger } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { ago, rupees, sum, title, trend } from '../lib/format.ts';
import type { InstallSummary, Overview as O } from '../lib/types.ts';

function Loading() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-32" />)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
    </div>
  );
}

function Dashboard({ o }: { o: O }) {
  const inst = o.installs;
  const total = (k: Exclude<keyof InstallSummary, 'app_env' | 'platform'>) => (inst ? sum(inst.summary, (r) => r[k]) : null);
  const newDaily = inst?.daily.map((d) => d.new_installs) ?? [];
  const signDaily = o.accounts?.daily.map((d) => d.signups) ?? [];
  const jobs = o.bhajan?.jobsByStatus ?? {};
  const jobsTotal = Object.values(jobs).reduce((a, b) => a + b, 0);
  const pushTotal = o.push ? sum(o.push, (r) => r.n) : null;

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Open right now" value={total('live_now')} icon={<Activity className="size-[18px]" />} tone="green" live hint="app open in the last 7 min" />
        <Stat label="Installs (not known gone)" value={total('installs_not_known_gone')} icon={<Smartphone className="size-[18px]" />} delta={trend(newDaily)} hint={`${total('known_uninstalled') ?? 0} uninstalled`} />
        <Stat label="Used in last 7 days" value={total('used_last_7d')} icon={<Users className="size-[18px]" />} tone="gold" hint={`${total('used_last_24h') ?? 0} in last 24 h`} />
        <Stat label="Accounts" value={o.accounts?.total ?? null} icon={<Users className="size-[18px]" />} tone="blue" delta={trend(signDaily)} />
        <Stat label="Yatra sessions" value={o.yatra?.sessions ?? null} icon={<Footprints className="size-[18px]" />} hint={o.yatra ? `${o.yatra.distanceKm.toLocaleString('en-IN')} km walked` : undefined} />
        <Stat label="Bhajan studio jobs" value={o.bhajan ? jobsTotal : null} icon={<Mic2 className="size-[18px]" />} tone="gold" hint={o.bhajan ? `${rupees(o.bhajan.costPaise)} spent` : undefined} />
        <Stat label="Devices with push" value={pushTotal} icon={<Bell className="size-[18px]" />} tone="blue" />
        <Stat label="Places in atlas" value={o.content?.atlasPlaces ?? null} icon={<Activity className="size-[18px]" />} hint={o.content ? `${o.content.bhakti} bhakti compositions` : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-semibold">Installs, last 30 days</h2>
          <p className="mb-3 text-xs text-ink-500">New installs by first heartbeat, and installs whose last open was that day.</p>
          {inst ? <Trend data={inst.daily} keys={[{ key: 'new_installs', label: 'New installs', color: '#6b1d28' }, { key: 'last_opened', label: 'Last opened', color: '#e8a63a' }]} /> : <NotSetUp what="Install tracking" />}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">By platform and environment</h2>
          {inst && inst.summary.length > 0 ? (
            <Donut data={inst.summary.map((r) => ({ name: `${r.platform} · ${r.app_env}`, value: r.installs_not_known_gone }))} />
          ) : inst ? <p className="text-sm text-ink-500">No heartbeats yet.</p> : <NotSetUp what="Install tracking" />}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="font-semibold">Sign-ups, last 30 days</h2>
          <div className="mt-3">{o.accounts ? <Trend data={o.accounts.daily} keys={[{ key: 'signups', label: 'Sign-ups', color: '#2c6253' }]} height={170} /> : <NotSetUp what="Accounts" />}</div>
        </Card>
        <Card>
          <h2 className="font-semibold">Yatra sessions, last 30 days</h2>
          <div className="mt-3">{o.yatra ? <Trend data={o.yatra.daily} keys={[{ key: 'sessions', label: 'Sessions', color: '#4f7cac' }]} height={170} /> : <NotSetUp what="Yatra" />}</div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Studio jobs by status</h2>
          {o.bhajan ? (jobsTotal > 0 ? <Donut data={Object.entries(jobs).map(([k, v]) => ({ name: title(k), value: v }))} height={150} /> : <p className="text-sm text-ink-500">No jobs yet.</p>) : <NotSetUp what="Bhajan Studio" />}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 font-semibold">App versions in use</h2>
          {inst && inst.versions.length > 0 ? <Bars data={inst.versions.slice(0, 6).map((v) => ({ name: `${v.app_version} ${v.platform}`, value: v.n }))} /> : <p className="text-sm text-ink-500">Nothing yet.</p>}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Analytics consent (latest choice)</h2>
          {o.consent && Object.keys(o.consent).length > 0 ? <Bars data={Object.entries(o.consent).map(([k, v]) => ({ name: title(k), value: v }))} /> : <p className="text-sm text-ink-500">No one has opted in to anything yet.</p>}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Accounts by language</h2>
          {o.accounts && Object.keys(o.accounts.byLocale).length > 0 ? <Donut height={150} data={Object.entries(o.accounts.byLocale).map(([k, v]) => ({ name: k, value: v }))} /> : <p className="text-sm text-ink-500">No accounts yet.</p>}
        </Card>
      </div>
    </motion.div>
  );
}

export function Overview() {
  const q = useQuery({ queryKey: ['overview'], queryFn: api.overview, refetchInterval: 60_000 });
  return (
    <>
      <PageHeader
        title="Overview"
        subtitle={q.data ? `Everything the app reports, anonymous and aggregated. Updated ${ago(q.data.generatedAt)}.` : 'Everything the app reports, anonymous and aggregated.'}
        actions={<Button variant="ghost" onClick={() => void q.refetch()} busy={q.isFetching}><RefreshCw className="size-4" aria-hidden />Refresh</Button>}
      />
      {q.isPending ? <Loading /> : q.isError ? <Card><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Card> : <Dashboard o={q.data} />}
    </>
  );
}
