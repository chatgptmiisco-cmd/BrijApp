import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Panel, Skeleton, Tabs, useToast } from '../ds/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { ago, title } from '../lib/format.ts';

type Tab = 'reports' | 'applications' | 'changes';
export function Moderation() {
  const q = useQuery({ queryKey: ['moderation'], queryFn: api.moderation });
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('reports');
  const [ask, setAsk] = useState<{ kind: 'app' | 'change' | 'report'; id: string; yes: boolean } | null>(null);
  const m = q.data;
  const act = async (fn: () => Promise<unknown>, done: string): Promise<boolean> => {
    try { await fn(); toast('ok', done); void qc.invalidateQueries({ queryKey: ['moderation'] }); void qc.invalidateQueries({ queryKey: ['seva'] }); void qc.invalidateQueries({ queryKey: ['command'] }); return true; }
    catch (e) { toast('bad', e instanceof ApiError && e.kind === 'forbidden' ? 'Seva review needs this admin to be added to the seva reviewers list.' : e instanceof Error ? e.message : 'Failed'); return false; }
  };
  return (
    <>
      <PageHeader module="moderation" title="Feedback & Moderation" sub="Reports and submissions from My Seva. The app has no general feedback form or crash reporting yet, so those queues do not exist." />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isPending ? <Skeleton className="h-64 w-full" /> : (
        <Stagger className="space-y-4">
          <Tabs label="Queue" value={tab} onChange={setTab} tabs={[{ value: 'reports', label: 'Reports', count: m!.reports.length }, { value: 'applications', label: 'Applications', count: m!.applications.length }, { value: 'changes', label: 'Change requests', count: m!.changes.length }]} />
          <Panel pad={false}>
            {tab === 'reports' ? (m!.reports.length ? <ul className="divide-y divide-[var(--line)]">{m!.reports.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-[13px]"><div><p className="font-medium">{r.org ?? r.org_id}</p><p className="text-[var(--muted)]">{title(r.reason)} · {ago(r.created_at)}</p>{r.note ? <p className="mt-1 max-w-xl">{r.note}</p> : null}</div>
                <div className="flex gap-2"><Button size="sm" onClick={() => setAsk({ kind: 'report', id: r.id, yes: false })}>Dismiss</Button><Button size="sm" variant="primary" onClick={() => setAsk({ kind: 'report', id: r.id, yes: true })}>Resolve</Button></div></li>))}</ul> : <EmptyState title="No open reports" />) : null}
            {tab === 'applications' ? (m!.applications.length ? <ul className="divide-y divide-[var(--line)]">{m!.applications.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-[13px]"><div><p className="font-medium">{r.org ?? r.name ?? 'New organisation'}</p><p className="text-[var(--muted)]">{title(r.kind)} · {r.documents} document(s) · {ago(r.created_at)}</p>
                {[r.org_type ? title(r.org_type) : null, [r.city, r.district, r.state].filter(Boolean).join(', ') || null, r.reg_number ? `Reg. ${r.reg_number}` : null].filter(Boolean).length ? <p className="mt-1">{[r.org_type ? title(r.org_type) : null, [r.city, r.district, r.state].filter(Boolean).join(', ') || null, r.reg_number ? `Reg. ${r.reg_number}` : null].filter(Boolean).join(' · ')}</p> : null}
                {[r.phone, r.email, r.website].filter(Boolean).length ? <p className="text-[var(--muted)]">{[r.phone, r.email, r.website].filter(Boolean).join(' · ')}</p> : null}
                {r.description ? <p className="mt-1 max-w-xl">{r.description}</p> : null}
                {r.note ? <p className="mt-1 max-w-xl text-[var(--muted)]">Note from applicant: {r.note}</p> : null}</div>
                <div className="flex gap-2"><Button size="sm" variant="danger" onClick={() => setAsk({ kind: 'app', id: r.id, yes: false })}>Reject</Button><Button size="sm" variant="primary" onClick={() => setAsk({ kind: 'app', id: r.id, yes: true })}>Approve</Button></div></li>))}</ul> : <EmptyState title="No applications waiting" />) : null}
            {tab === 'changes' ? (m!.changes.length ? <ul className="divide-y divide-[var(--line)]">{m!.changes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-[13px]"><div><p className="font-medium">{r.org ?? r.org_id}</p><p className="text-[var(--muted)]">Changes: {(r.fields ?? []).map(title).join(', ') || 'unknown'} · {ago(r.created_at)}</p></div>
                <div className="flex gap-2"><Button size="sm" variant="danger" onClick={() => setAsk({ kind: 'change', id: r.id, yes: false })}>Reject</Button><Button size="sm" variant="primary" onClick={() => setAsk({ kind: 'change', id: r.id, yes: true })}>Approve</Button></div></li>))}</ul> : <EmptyState title="No change requests" />) : null}
          </Panel>
          <p className="text-[12px] text-[var(--muted)]">Decisions here run the existing My Seva review functions, which check their own reviewer list. <Badge>seva_admins</Badge></p>
        </Stagger>
      )}
      <ConfirmDialog open={!!ask} onClose={() => setAsk(null)} title={ask ? `${ask.yes ? (ask.kind === 'report' ? 'Resolve' : 'Approve') : ask.kind === 'report' ? 'Dismiss' : 'Reject'} this ${ask.kind === 'app' ? 'application' : ask.kind}?` : ''} confirmLabel="Confirm" danger={!!ask && !ask.yes} needReason={ask?.kind === 'app'} body="The person who submitted it will see the outcome."
        onConfirm={async (note) => {
          if (!ask) return;
          if (ask.kind === 'app') {
            // Save the decision; then tell the applicant by push (best effort: the decision stands either way).
            if (!(await act(() => api.sevaReviewApplication(ask.id, ask.yes, note), 'Decision saved'))) return;
            const n = await api.sevaNotifyDecision(ask.id);
            toast(n && n.sent > 0 ? 'ok' : 'bad', n && n.sent > 0 ? 'The applicant was notified.' : 'No notification was sent (no phone registered for notifications, or notifications are not set up yet). They will see the result in My requests.');
            return;
          }
          await act(() => (ask.kind === 'change' ? api.sevaReviewChange(ask.id, ask.yes) : api.sevaResolveReport(ask.id, ask.yes ? 'resolved' : 'dismissed')), 'Done');
        }} />
    </>
  );
}
