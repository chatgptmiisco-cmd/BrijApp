import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { Kpi } from '../ds/Kpi.tsx';
import { Badge, Button, ConfirmDialog, ErrorState, Panel, Select, Skeleton, TextField, useToast } from '../ds/ui.tsx';
import { useMe } from '../hooks/queries.ts';
import { api } from '../lib/api.ts';
import { ago, num, pct, title } from '../lib/format.ts';
import { supabase } from '../lib/supabase.ts';

const ENV = [{ value: '', label: 'All environments' }, { value: 'production', label: 'Production' }, { value: 'dev', label: 'Development' }, { value: 'staging', label: 'Staging' }];
const PLAT = [{ value: '', label: 'All platforms' }, { value: 'android', label: 'Android' }, { value: 'ios', label: 'iOS' }];
const tone = (s: string) => (s === 'sent' ? 'ok' : s === 'failed' ? 'bad' : s === 'cancelled' ? 'mute' : 'warn');

export function Notifications() {
  const me = useMe().data;
  const qc = useQueryClient();
  const toast = useToast();
  const stats = useQuery({ queryKey: ['push'], queryFn: api.push });
  const [f, setF] = useState({ title: '', body: '', route: '', env: 'production', platform: '' });
  const aud = useQuery({ queryKey: ['audience', f.env, f.platform], queryFn: () => api.audience(f.env, f.platform) });
  const [send, setSend] = useState<{ id: string; audience: number } | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const s = stats.data;
  const valid = f.title.trim().length >= 3 && f.title.length <= 60 && f.body.trim().length >= 5 && f.body.length <= 178 && (f.route === '' || f.route.startsWith('/'));

  async function draft() {
    setBusy(true);
    try { const d = await api.draftNotification({ title: f.title.trim(), body: f.body.trim(), route: f.route.trim(), env: f.env, platform: f.platform }); setSend(d); setTyped(''); void qc.invalidateQueries({ queryKey: ['push'] }); }
    catch (e) { toast('bad', e instanceof Error ? e.message : 'Could not save the draft'); } finally { setBusy(false); }
  }
  async function dispatch() {
    if (!send) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('admin-send-push', { body: { id: send.id, confirm: String(send.audience) } });
    setBusy(false);
    if (error) { toast('bad', 'Sending is not available: the admin-send-push function is not deployed or refused the request.'); return; }
    toast('ok', `Sent to ${num((data as { sent?: number })?.sent ?? 0)} devices`);
    setSend(null); setF({ title: '', body: '', route: '', env: 'production', platform: '' }); void qc.invalidateQueries({ queryKey: ['push'] });
  }
  return (
    <>
      <PageHeader module="notifications" title="Notifications" sub="Push to devices that allowed notifications. Sending is immediate; scheduling is not available." />
      {stats.isError ? <ErrorState error={stats.error} onRetry={() => void stats.refetch()} /> : (
        <Stagger className="space-y-5">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi loading={stats.isPending} label="Devices with push" value={s?.installsWithPush ?? null} hint={s ? `${pct(s.installsWithPush, s.installs) ?? 'n/a'}% of known devices` : undefined} />
            <Kpi loading={stats.isPending} label="Registered tokens" value={s ? s.tokens.reduce((a, t) => a + t.n, 0) : null} />
            <Kpi loading={stats.isPending} label="Dead tokens" value={s?.deadTokens ?? null} hint="removed on next send" />
            <Kpi loading={stats.isPending} label="Opened (all time)" value={s?.opened ?? null} unavailable="needs notification_open events" />
          </section>
          {me?.can.notify ? (
            <Panel title="New notification">
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <TextField label={`Title (${f.title.length}/60)`} maxLength={60} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
                  <label className="block text-[13px] font-medium">Message ({f.body.length}/178)<textarea maxLength={178} rows={3} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className="field mt-1 w-full p-3 font-normal" /></label>
                  <TextField label="Opens screen (optional, starts with /)" placeholder="/shravan" value={f.route} onChange={(e) => setF({ ...f, route: e.target.value })} />
                  <div className="flex flex-wrap gap-2"><Select label="Environment" value={f.env} onChange={(v) => setF({ ...f, env: v })} options={ENV} /><Select label="Platform" value={f.platform} onChange={(v) => setF({ ...f, platform: v })} options={PLAT} /></div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-[var(--muted)]">Preview</p>
                  <div className="rounded-2xl border border-[var(--line-strong)] bg-[var(--bg)] p-3.5 shadow-sm"><p className="text-[11px] text-[var(--muted)]">Mera Braj · now</p><p className="mt-0.5 text-[13px] font-semibold">{f.title || 'Title'}</p><p className="text-[13px] text-[var(--muted)]">{f.body || 'Message'}</p></div>
                  <p className="mt-3 text-[13px]">Audience: <b>{aud.isPending ? '…' : `${num(aud.data?.devices ?? 0)} devices`}</b> <span className="text-[var(--muted)]">({num(aud.data?.people ?? 0)} signed-in people)</span></p>
                  <p className="mt-1 text-[12px] text-[var(--muted)]">Push is a convenience, never a requirement. Keep messages useful and rare.</p>
                  <Button className="mt-3" variant="primary" busy={busy} disabled={!valid || !aud.data?.devices} onClick={() => void draft()}>Review and send…</Button>
                </div>
              </div>
            </Panel>
          ) : null}
          <Panel title="History" pad={false}>
            {s ? (s.history.length ? <ul className="divide-y divide-[var(--line)]">{s.history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-[13px]"><div><p className="font-medium">{h.title}</p><p className="text-[var(--muted)]">{h.body}</p><p className="mt-1 text-[11px] text-[var(--muted)]">{ago(h.created_at)} · {h.app_env ? title(h.app_env) : 'all environments'}{h.note ? ` · ${h.note}` : ''}</p></div>
                <div className="text-right"><Badge tone={tone(h.status)} dot>{title(h.status)}</Badge><p className="mt-1 text-[11px] text-[var(--muted)]">{h.sent !== null ? `${num(h.sent)} sent · ${num(h.failed ?? 0)} failed · ${num(h.opened)} opened` : `audience ${num(h.audience_size ?? 0)}`}</p>
                  {h.status === 'draft' && me?.can.notify ? <Button size="sm" variant="ghost" onClick={async () => { await api.cancelNotification(h.id); void qc.invalidateQueries({ queryKey: ['push'] }); }}>Cancel draft</Button> : null}</div></li>))}</ul> : <p className="p-5 text-[13px] text-[var(--muted)]">Nothing has been sent from the admin.</p>) : <Skeleton className="m-5 h-24" />}
          </Panel>
        </Stagger>
      )}
      <ConfirmDialog open={!!send} onClose={() => setSend(null)} needReason={false} danger confirmLabel={`Send to ${send?.audience ?? 0} devices`} title="Send this notification now?" body={<><p>It goes to <b>{num(send?.audience ?? 0)}</b> devices immediately and cannot be recalled.</p><p className="mt-2">Type the number of devices to confirm:</p><input aria-label="Confirm device count" value={typed} onChange={(e) => setTyped(e.target.value)} className="field mt-1 h-9 w-full px-3" /></>}
        onConfirm={async () => { if (typed.trim() !== String(send?.audience)) throw new Error('The number does not match.'); await dispatch(); }} />
    </>
  );
}
