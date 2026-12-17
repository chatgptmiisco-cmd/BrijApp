import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { Bars } from '../ds/charts.tsx';
import { DataTable, type Column } from '../ds/DataTable.tsx';
import { Kpi } from '../ds/Kpi.tsx';
import { Badge, Button, ConfirmDialog, ErrorState, Panel, SearchInput, Segmented, Select, Skeleton, StatusDot, TextField, useDebounced, useToast } from '../ds/ui.tsx';
import { useMe, usePaged } from '../hooks/queries.ts';
import { ThemePreview } from '../components/Brand.tsx';
import { useTheme } from '../hooks/useTheme.tsx';
import { THEMES } from '../lib/themes.ts';
import { api } from '../lib/api.ts';
import { ago, bytes, num, title, when } from '../lib/format.ts';
import type { AuditRow, Role } from '../lib/types.ts';

export function Health() {
  const q = useQuery({ queryKey: ['health'], queryFn: api.health, refetchInterval: 30_000 });
  const h = q.data;
  const lag = h?.ingest.lagSeconds;
  return (
    <>
      <PageHeader module="health" title="System Health" sub={<>Refreshes every 30 seconds. <Badge tone="ok">Real time</Badge> database, jobs · <Badge tone="warn">Delayed</Badge> storage sizes and slow queries are sampled by the database.</>} />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <Stagger className="space-y-5">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi loading={q.isPending} label="Database size" value={h?.db.bytes ?? null} format={bytes} />
            <Kpi loading={q.isPending} label="Connections" value={h?.db.connections ?? null} />
            <Kpi loading={q.isPending} label="Cache hit" value={h?.db.cacheHit ?? null} format={(n) => `${n}%`} unavailable="no reads yet" />
            <Kpi loading={q.isPending} label="Events last hour" value={h?.ingest.eventsLastHour ?? null} hint={lag != null ? `last event ${Math.round(lag)}s ago` : 'none yet'} />
            <Kpi loading={q.isPending} label="Bhajan jobs failed (24h)" value={h?.jobs.failed24h ?? null} hint={h ? `of ${h.jobs.total24h}` : undefined} />
            <Kpi loading={q.isPending} label="Stuck jobs" value={h?.jobs.stuck ?? null} />
            <Kpi loading={q.isPending} label="Dead push tokens" value={h?.push.dead ?? null} />
            <Kpi loading={q.isPending} label="Admin actions (24h)" value={h?.audit24h ?? null} />
          </section>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Largest tables">{h ? <Bars data={h.db.tables.slice(0, 8).map((t) => ({ name: t.name, value: t.bytes }))} unit="B" /> : <Skeleton className="h-40 w-full" />}</Panel>
            <Panel title="Storage buckets">{h?.storage.length ? <ul className="space-y-1.5 text-[13px]">{h.storage.map((b) => <li key={b.bucket} className="flex justify-between"><span>{b.bucket}</span><span className="tnum text-[var(--muted)]">{num(b.objects)} files · {bytes(b.bytes)}</span></li>)}</ul> : <p className="text-[13px] text-[var(--muted)]">No buckets.</p>}</Panel>
            <Panel title="Recent job failures">{h?.jobs.recentFailures.length ? <ul className="space-y-1.5 text-[13px]">{h.jobs.recentFailures.map((j) => <li key={j.id} className="flex justify-between"><span className="flex items-center gap-2"><StatusDot tone="bad" />{title(j.category)}{j.provider ? ` · ${j.provider}` : ''}</span><span className="text-[var(--muted)]">{ago(j.created_at)}</span></li>)}</ul> : <p className="text-[13px] text-[var(--muted)]">No failures.</p>}</Panel>
            <Panel title="Ingestion and data">
              <ul className="space-y-1.5 text-[13px]"><li className="flex justify-between"><span>Last usage event</span><span className="text-[var(--muted)]">{h?.ingest.lastEvent ? ago(h.ingest.lastEvent) : 'none yet'}</span></li><li className="flex justify-between"><span>Last device check-in</span><span className="text-[var(--muted)]">{h?.ingest.lastHeartbeat ? ago(h.ingest.lastHeartbeat) : 'never'}</span></li><li className="flex justify-between"><span>Atlas places</span><span>{num(h?.atlas.places)} · loaded {h?.atlas.loadedAt ? ago(h.atlas.loadedAt) : 'n/a'}</span></li></ul>
              <p className="mt-3 text-[12px] text-[var(--muted)]">Crash and error reporting is not collected by the app, so there is no crash rate here.</p>
            </Panel>
          </div>
          {h?.db.slow ? <Panel title="Slowest queries (owner only)"><ul className="space-y-2 text-[12px]">{h.db.slow.map((s, i) => <li key={i}><code className="block truncate">{s.query}</code><span className="text-[var(--muted)]">{num(s.calls)} calls · {s.mean_ms.toFixed(1)} ms average</span></li>)}</ul></Panel> : null}
        </Stagger>
      )}
    </>
  );
}

const ROLES: { value: Role; label: string }[] = [{ value: 'owner', label: 'Super Admin' }, { value: 'content_manager', label: 'Content Manager' }, { value: 'support', label: 'Support' }, { value: 'analyst', label: 'Analyst' }, { value: 'viewer', label: 'Read-only' }];
export function Team() {
  const q = useQuery({ queryKey: ['team'], queryFn: api.team });
  const qc = useQueryClient();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('analyst');
  const [ask, setAsk] = useState<{ kind: 'set'; email: string; role: Role } | { kind: 'remove'; id: string; email: string } | null>(null);
  const done = () => { void qc.invalidateQueries({ queryKey: ['team'] }); toast('ok', 'Saved'); };
  return (
    <>
      <PageHeader module="admin" title="Team & Roles" sub="Only people who already have a Supabase account can be added. Roles are enforced by the database, not the screen." />
      <Stagger className="space-y-5">
        <Panel title="Add or change a person">
          <div className="flex flex-wrap items-end gap-3"><div className="w-72"><TextField label="Account email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div><Select label="Role" value={role} onChange={(v) => setRole(v as Role)} options={ROLES} /><Button variant="primary" disabled={!email.includes('@')} onClick={() => setAsk({ kind: 'set', email: email.trim(), role })}>Save role</Button></div>
          <p className="mt-3 text-[12px] text-[var(--muted)]">Super Admin: everything. Content Manager: content and flags. Support: users and moderation. Analyst: analytics, no personal detail. Read-only: dashboards only.</p>
        </Panel>
        <Panel pad={false} title={<span className="px-0">Admins</span>}>
          {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <Skeleton className="m-5 h-24" /> : <ul className="divide-y divide-[var(--line)]">{q.data.map((t) => <li key={t.user_id} className="flex items-center justify-between gap-3 p-4 text-[13px]"><div><p className="font-medium">{t.email}</p><p className="text-[var(--muted)]">added {when(t.created_at).split(',')[0]} · last sign-in {t.last_sign_in_at ? ago(t.last_sign_in_at) : 'never'}</p></div><div className="flex items-center gap-2"><Badge tone="brand">{ROLES.find((r) => r.value === t.role)?.label}</Badge><Button size="sm" variant="ghost" onClick={() => setAsk({ kind: 'remove', id: t.user_id, email: t.email })}>Remove</Button></div></li>)}</ul>}
        </Panel>
      </Stagger>
      <ConfirmDialog open={!!ask} onClose={() => setAsk(null)} danger={ask?.kind === 'remove'} title={ask?.kind === 'remove' ? `Remove ${ask.email}?` : `Set ${ask?.email} to ${ROLES.find((r) => r.value === (ask as { role: Role } | null)?.role)?.label}?`} confirmLabel="Confirm" onConfirm={async (reason) => { if (!ask) return; if (ask.kind === 'set') await api.setTeam(ask.email, ask.role, reason); else await api.removeTeam(ask.id, reason); done(); }} body="The last Super Admin cannot be removed or demoted." />
    </>
  );
}

export function Audit() {
  const [action, setAction] = useState('');
  const [qs, setQs] = useState('');
  const dq = useDebounced(qs);
  const [actions, setActions] = useState<string[]>([]);
  const p = usePaged<AuditRow>(['audit', action, dq], async (c) => { const r = await api.audit({ action, q: dq }, c); setActions(r.actions); return r; });
  const cols: Column<AuditRow>[] = [
    { key: 'at', header: 'When', cell: (r) => when(r.created_at), csv: (r) => r.created_at },
    { key: 'actor', header: 'Who', cell: (r) => <>{r.actor} <Badge>{r.actor_role ?? 'system'}</Badge></>, csv: (r) => r.actor },
    { key: 'action', header: 'Action', cell: (r) => <span className="font-mono text-xs">{r.action}</span>, csv: (r) => r.action },
    { key: 'entity', header: 'Target', cell: (r) => `${r.entity_type}${r.entity_id ? ` · ${r.entity_id.slice(0, 12)}` : ''}`, csv: (r) => r.entity_id },
    { key: 'reason', header: 'Reason', cell: (r) => r.reason ?? '-', csv: (r) => r.reason },
  ];
  return (
    <>
      <PageHeader title="Audit trail" sub="Every change and every sensitive read. Entries cannot be edited or deleted from here." />
      <Panel pad={false}>
        <div className="flex flex-wrap gap-2 border-b border-[var(--line)] p-3"><SearchInput className="w-56" value={qs} onChange={setQs} placeholder="Search reason or target" /><Select label="Action" value={action} onChange={setAction} options={[{ value: '', label: 'Any action' }, ...actions.map((a) => ({ value: a, label: a }))]} /></div>
        <DataTable id="audit" columns={cols} rows={p.rows} total={p.total} loading={p.loading} error={p.error} onRetry={p.refetch} hasMore={!!p.hasMore} loadingMore={p.loadingMore} onLoadMore={p.loadMore} rowKey={(r) => String(r.id)} exportName="audit" />
      </Panel>
    </>
  );
}

export function Flags() {
  const me = useMe().data;
  const q = useQuery({ queryKey: ['flags'], queryFn: api.flags });
  const qc = useQueryClient();
  const [ask, setAsk] = useState<{ key: string; enabled: boolean } | null>(null);
  return (
    <>
      <PageHeader module="admin" title="Feature flags" sub="Switches the app reads. Changes reach phones the next time they refresh." />
      <Panel pad={false}>
        {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <Skeleton className="m-5 h-24" /> : <ul className="divide-y divide-[var(--line)]">{q.data.map((f) => (
          <li key={f.key} className="flex items-center justify-between gap-3 p-4 text-[13px]"><div><p className="font-mono text-xs font-medium">{f.key}</p><p className="text-[var(--muted)]">{f.note ?? 'No note'} · changed {ago(f.updated_at)}</p></div>
            <button role="switch" aria-checked={f.enabled} aria-label={`${f.key} ${f.enabled ? 'on' : 'off'}`} disabled={!me?.can.flags} onClick={() => setAsk({ key: f.key, enabled: !f.enabled })} className={`relative h-6 w-11 rounded-full transition ${f.enabled ? 'bg-saffron-500' : 'bg-ink-300'} disabled:opacity-50`}><span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${f.enabled ? 'left-[22px]' : 'left-0.5'}`} /></button></li>))}</ul>}
      </Panel>
      <ConfirmDialog open={!!ask} onClose={() => setAsk(null)} title={`Turn ${ask?.key} ${ask?.enabled ? 'on' : 'off'}?`} confirmLabel="Confirm" onConfirm={async (reason) => { await api.setFlag(ask!.key, ask!.enabled, reason); await qc.invalidateQueries({ queryKey: ['flags'] }); }} />
    </>
  );
}

export function Settings() {
  const me = useMe().data;
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [dense, setDense] = useState(localStorage.getItem('mb-density') === 'compact');
  const [days, setDays] = useState('365');
  const [ask, setAsk] = useState(false);
  return (
    <>
      <PageHeader module="admin" title="Settings" sub="Preferences are saved in this browser." />
      <Stagger className="space-y-5">
        <Panel title="Theme" aside={<span className="text-[11px] text-[var(--muted)]">Saved in this browser</span>}>
          <div role="radiogroup" aria-label="Theme" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{THEMES.map((t) => <ThemePreview key={t.id} t={t} active={theme === t.id} onPick={() => setTheme(t.id)} />)}</div>
        </Panel>
        <Panel title="Tables"><div className="flex items-center justify-between text-[13px]"><span>Row density</span><Segmented label="Density" value={dense ? 'compact' : 'comfortable'} onChange={(v) => { localStorage.setItem('mb-density', v); setDense(v === 'compact'); }} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} /></div></Panel>
        <Panel title="Session"><p className="text-[13px] text-[var(--muted)]">Signed in as {me?.email} with the role {me ? ROLES.find((r) => r.value === me.role)?.label : '…'}. Sign-in uses email and password.</p></Panel>
        {me?.can.purge ? <Panel title="Usage-event retention"><div className="flex flex-wrap items-end gap-3"><div className="w-40"><TextField label="Delete events older than (days)" type="number" min={30} value={days} onChange={(e) => setDays(e.target.value)} /></div><Button variant="danger" disabled={Number(days) < 30} onClick={() => setAsk(true)}>Delete old events…</Button></div><p className="mt-2 text-[12px] text-[var(--muted)]">Anonymous usage events only. At least 30 days must be kept. Accounts and content are not touched.</p></Panel> : null}
      </Stagger>
      <ConfirmDialog open={ask} onClose={() => setAsk(false)} danger title={`Delete usage events older than ${days} days?`} confirmLabel="Delete" body="This cannot be undone." onConfirm={async (reason) => { const r = await api.purgeEvents(Number(days), reason); toast('ok', `${num(r.deleted)} events deleted`); }} />
    </>
  );
}
