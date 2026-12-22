import { useQueryClient, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '../components/Page.tsx';
import { DataTable, type Column } from '../ds/DataTable.tsx';
import { Badge, Button, ConfirmDialog, Drawer, ErrorState, Panel, Select, SearchInput, Skeleton, useDebounced, useToast } from '../ds/ui.tsx';
import { usePaged, useMe } from '../hooks/queries.ts';
import { api } from '../lib/api.ts';
import { ago, duration, num, phone, title, when } from '../lib/format.ts';
import { toCsv } from '../lib/csv.ts';
import { loadFilters, saveFilter, deleteFilter, type SavedFilter } from '../lib/saved-filters.ts';
import type { UserRow } from '../lib/types.ts';

const STATUS = [{ value: '', label: 'Any status' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }, { value: 'deleted', label: 'Deleted' }];
const LOCALE = [{ value: '', label: 'Any language' }, { value: 'en', label: 'English' }, { value: 'hi', label: 'Hindi' }, { value: 'gu', label: 'Gujarati' }];
const tone = (s: string) => (s === 'active' ? 'ok' : s === 'suspended' ? 'warn' : 'mute');

function Detail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const me = useMe().data;
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['user', id], queryFn: () => api.user(id!), enabled: !!id });
  const [ask, setAsk] = useState<'suspended' | 'active' | null>(null);
  const d = q.data;
  return (
    <Drawer open={!!id} onClose={onClose} title={d?.name ?? 'Person'} subtitle={d ? [d.email, d.phone ? phone(d.phone) : null].filter(Boolean).join(' · ') || 'No email or phone' : ''}>
      {q.isPending ? <Skeleton className="h-40 w-full" /> : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : d ? (
        <div className="space-y-5 text-[13px]">
          <div className="flex flex-wrap items-center gap-2"><Badge tone={tone(d.status)} dot>{title(d.status)}</Badge><Badge>{d.locale.toUpperCase()}</Badge>{d.providers.map((p) => <Badge key={p}>{p}</Badge>)}</div>
          <dl className="grid grid-cols-2 gap-3">
            <div><dt className="text-[var(--muted)]">Email</dt><dd className="break-all">{d.email ?? '-'}</dd></div>
            <div><dt className="text-[var(--muted)]">Phone</dt><dd>{phone(d.phone)}</dd></div>
            <div><dt className="text-[var(--muted)]">Joined</dt><dd>{when(d.createdAt)}</dd></div>
            <div><dt className="text-[var(--muted)]">Last sign-in</dt><dd>{d.lastSignIn ? ago(d.lastSignIn) : 'never'}</dd></div>
            <div><dt className="text-[var(--muted)]">Yatras</dt><dd>{num(d.yatraTotals.sessions)} · {num(Math.round(d.yatraTotals.km))} km</dd></div>
            <div><dt className="text-[var(--muted)]">Naam Jaap</dt><dd>{num(d.jaap.total)} over {num(d.jaap.activeDays)} days</dd></div>
            <div><dt className="text-[var(--muted)]">Sankalps</dt><dd>{num(d.sankalp.created)} ({num(d.sankalp.active)} active)</dd></div>
            <div><dt className="text-[var(--muted)]">Bhajans</dt><dd>{num(d.bhajans.created)} · {num(d.bhajans.failed)} failed jobs</dd></div>
          </dl>
          <section><h3 className="mb-1.5 font-semibold">Consent</h3>{Object.keys(d.consent).length ? <ul className="space-y-1">{Object.entries(d.consent).map(([k, v]) => <li key={k} className="flex justify-between"><span>{title(k)}</span><Badge tone={v === 'granted' ? 'ok' : 'mute'}>{v}</Badge></li>)}</ul> : <p className="text-[var(--muted)]">No consent choices recorded.</p>}</section>
          <section><h3 className="mb-1.5 font-semibold">Devices</h3>{d.devices.length ? <ul className="space-y-1">{d.devices.map((v, i) => <li key={i} className="flex justify-between"><span>{v.platform} · {v.env}</span><span className="text-[var(--muted)]">{ago(v.lastSeen)}</span></li>)}</ul> : <p className="text-[var(--muted)]">No devices registered.</p>}</section>
          <section><h3 className="mb-1.5 font-semibold">Recent yatras</h3>{d.yatras.length ? <ul className="space-y-1">{d.yatras.map((y) => <li key={y.id} className="flex justify-between gap-3"><span className="truncate">{y.name}</span><span className="shrink-0 text-[var(--muted)]">{y.km.toFixed(1)} km · {duration(y.minutes * 60)} · {y.completion ?? 'open'}</span></li>)}</ul> : <p className="text-[var(--muted)]">None.</p>}</section>
          {d.usage.length ? <section><h3 className="mb-1.5 font-semibold">App usage (events)</h3><ul className="space-y-1">{d.usage.map((u) => <li key={u.event} className="flex justify-between"><span>{title(u.event)}</span><span className="text-[var(--muted)]">{num(u.count)} · {ago(u.last)}</span></li>)}</ul></section> : null}
          <section className="rounded-lg bg-[var(--bg)] p-3 text-[12px] text-[var(--muted)]"><b className="text-[var(--text)]">Not available:</b> {d.unavailable.join(', ')}. Sankalp titles, exact yatra points, push tokens and recordings are never shown. Viewing this record was written to the audit trail.</section>
          {me?.can.usersManage ? <div className="flex gap-2 border-t border-[var(--line)] pt-4">{d.status === 'active' ? <Button variant="danger" onClick={() => setAsk('suspended')}>Suspend account</Button> : d.status === 'suspended' ? <Button onClick={() => setAsk('active')}>Reactivate account</Button> : null}</div> : null}
          <ConfirmDialog open={ask !== null} onClose={() => setAsk(null)} danger={ask === 'suspended'} title={ask === 'suspended' ? 'Suspend this account?' : 'Reactivate this account?'} body="This is recorded in the audit trail with your reason." confirmLabel={ask === 'suspended' ? 'Suspend' : 'Reactivate'} onConfirm={async (reason) => { await api.setAccountStatus(d.id, ask!, reason); toast('ok', 'Account updated'); await qc.invalidateQueries({ queryKey: ['user', id] }); void qc.invalidateQueries({ queryKey: ['users'] }); }} />
        </div>
      ) : null}
    </Drawer>
  );
}

export function Users() {
  const me = useMe().data;
  const toast = useToast();
  const [qs, setQs] = useState('');
  const [status, setStatus] = useState('');
  const [locale, setLocale] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [saved, setSaved] = useState<SavedFilter[]>(() => loadFilters('users'));
  const dq = useDebounced(qs);
  const p = usePaged<UserRow>(['users', dq, status, locale], (c) => api.users({ q: dq, status, locale }, c));
  const cols: Column<UserRow>[] = [
    { key: 'name', header: 'Name', cell: (r) => <span className="font-medium">{r.name ?? <span className="text-[var(--muted)]">No name</span>}</span>, csv: (r) => r.name },
    { key: 'email', header: 'Email', cell: (r) => <span className="text-[var(--muted)]">{r.email ?? '-'}</span>, csv: (r) => r.email },
    { key: 'phone', header: 'Phone', cell: (r) => <span className="tnum text-[var(--muted)]">{phone(r.phone)}</span>, csv: (r) => r.phone },
    { key: 'status', header: 'Status', cell: (r) => <Badge tone={tone(r.status)} dot>{title(r.status)}</Badge>, csv: (r) => r.status },
    { key: 'locale', header: 'Language', cell: (r) => r.locale.toUpperCase(), csv: (r) => r.locale },
    { key: 'yatras', header: 'Yatras', align: 'right', cell: (r) => num(r.yatras), csv: (r) => r.yatras },
    { key: 'sankalps', header: 'Sankalps', align: 'right', cell: (r) => num(r.sankalps), csv: (r) => r.sankalps },
    { key: 'bhajans', header: 'Bhajans', align: 'right', cell: (r) => num(r.bhajans), csv: (r) => r.bhajans },
    { key: 'joined', header: 'Joined', cell: (r) => when(r.created_at).split(',')[0], csv: (r) => r.created_at },
    { key: 'seen', header: 'Last sign-in', cell: (r) => (r.last_sign_in_at ? ago(r.last_sign_in_at) : 'never'), csv: (r) => r.last_sign_in_at },
  ];
  return (
    <>
      <PageHeader module="users" title="Users & Community" sub="Full names, emails and phone numbers. Listing, opening and exporting people is written to the audit trail." actions={me?.can.usersExport ? <Button size="sm" icon={<Download className="size-3.5" />} onClick={() => setExporting(true)}>Export…</Button> : null} />
      <Panel pad={false}>
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-3">
          <SearchInput className="w-56" value={qs} onChange={setQs} placeholder="Search name, email or phone" />
          <Select label="Status" value={status} onChange={setStatus} options={STATUS} />
          <Select label="Language" value={locale} onChange={setLocale} options={LOCALE} />
          <Select label="Saved filters" value="" onChange={(n) => { const f = saved.find((s) => s.name === n); if (f) { setQs(f.value.q ?? ''); setStatus(f.value.status ?? ''); setLocale(f.value.locale ?? ''); } }} options={[{ value: '', label: saved.length ? 'Saved filters' : 'No saved filters' }, ...saved.map((s) => ({ value: s.name, label: s.name }))]} />
          <Button size="sm" variant="ghost" onClick={() => { const n = prompt('Name this filter')?.trim(); if (n) setSaved(saveFilter('users', { name: n, value: { q: qs, status, locale } })); }}>Save filter</Button>
          {saved.length ? <Button size="sm" variant="ghost" onClick={() => { const n = prompt('Remove which saved filter?')?.trim(); if (n) setSaved(deleteFilter('users', n)); }}>Remove…</Button> : null}
        </div>
        <DataTable id="users" columns={cols} rows={p.rows} total={p.total} loading={p.loading} error={p.error} onRetry={p.refetch} hasMore={!!p.hasMore} loadingMore={p.loadingMore} onLoadMore={p.loadMore} rowKey={(r) => r.id} onOpen={(r) => setOpen(r.id)} exportName="users-page" />
      </Panel>
      <Detail id={open} onClose={() => setOpen(null)} />
      <ConfirmDialog open={exporting} onClose={() => setExporting(false)} title="Export users" body="Names, emails and phone numbers with dates. Up to 5,000 rows. The export is recorded in the audit trail." confirmLabel="Download CSV" onConfirm={async (reason) => {
        const rows = await api.exportUsers({ status, locale }, reason);
        const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
        const a = document.createElement('a'); a.href = url; a.download = `users-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url);
        toast('ok', `Exported ${rows.length} rows`);
      }} />
    </>
  );
}
