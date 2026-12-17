import { useQuery, useQueryClient } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { Bars } from '../ds/charts.tsx';
import { DataTable, type Column } from '../ds/DataTable.tsx';
import { Kpi } from '../ds/Kpi.tsx';
import { Badge, Button, ConfirmDialog, Drawer, ErrorState, Panel, Progress, Segmented, Select, SearchInput, Skeleton, useDebounced, useToast } from '../ds/ui.tsx';
import { useMe, usePaged } from '../hooks/queries.ts';
import { api } from '../lib/api.ts';
import { ago, num, pct, title } from '../lib/format.ts';
import type { BhaktiItem, StoryItem } from '../lib/types.ts';

type Item = StoryItem | BhaktiItem;
const STATUSES = [{ value: '', label: 'Any status' }, { value: 'draft', label: 'Draft' }, { value: 'review', label: 'In review' }, { value: 'published', label: 'Published' }];
const sTone = (s: string) => (s === 'published' ? 'ok' : s === 'review' ? 'warn' : 'mute');

function History_({ kind, id, onClose }: { kind: 'story' | 'bhakti'; id: string | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['revisions', kind, id], queryFn: () => api.revisions(kind, id!), enabled: !!id });
  return (
    <Drawer open={!!id} onClose={onClose} title="Change history" subtitle={id ?? ''}>
      {q.isPending ? <Skeleton className="h-32 w-full" /> : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.data.length === 0 ? <p className="text-[13px] text-[var(--muted)]">No changes have been made through the admin yet.</p> : (
        <ol className="space-y-3 text-[13px]">{q.data.map((r) => (
          <li key={r.id} className="rounded-lg border border-[var(--line)] p-3"><p className="flex justify-between"><b>{title(r.field)}</b><span className="text-[var(--muted)]">{ago(r.created_at)}</span></p><p className="mt-1"><Badge>{r.old_value ?? 'unset'}</Badge> → <Badge tone="brand">{r.new_value ?? 'unset'}</Badge></p><p className="mt-1.5 text-[12px] text-[var(--muted)]">{r.actor} · {r.reason ?? 'no reason'}</p></li>
        ))}</ol>
      )}
    </Drawer>
  );
}


const COLS = [{ key: 'draft', label: 'Draft', hint: 'being prepared' }, { key: 'review', label: 'In review', hint: 'waiting for a decision' }, { key: 'published', label: 'Published', hint: 'live in the app' }] as const;
function BoardColumn({ kind, status, label, hint, onMove, canWrite }: { kind: 'story' | 'bhakti'; status: string; label: string; hint: string; onMove: (item: Item, to: string) => void; canWrite: boolean }) {
  const p = usePaged<Item>(['content-board', kind, status], (c) => api.contentItems(kind, { status }, c, 12) as Promise<{ items: Item[]; total: number; next: number | null }>);
  const next = status === 'draft' ? 'review' : status === 'review' ? 'published' : null;
  return (
    <section aria-label={label} className="flex min-h-[200px] flex-col rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-2.5">
      <header className="mb-2 flex items-center justify-between px-1.5"><div><h3 className="text-[13px] font-semibold">{label}</h3><p className="text-[11px] text-[var(--muted)]">{hint}</p></div><Badge tone={sTone(status)}>{num(p.total)}</Badge></header>
      <div className="flex-1 space-y-2">
        {p.loading ? <Skeleton className="h-16 w-full" /> : p.rows.map((r) => (
          <motion.article key={r.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 text-[13px] shadow-[var(--shadow-card)]">
            <p className="font-medium leading-snug">{r.title ?? r.id}</p>
            <p className="mt-0.5 text-[11px] text-[var(--muted)]">{title('region' in r ? r.region : r.category)} · {ago(r.updated_at)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">{r.issues.length ? <Badge tone="warn">{r.issues.length} issue{r.issues.length > 1 ? 's' : ''}</Badge> : <Badge tone="ok">clean</Badge>}
              {canWrite && next ? <Button size="sm" variant="ghost" className="ml-auto" onClick={() => onMove(r, next)}>{next === 'review' ? 'Send to review' : 'Publish'}</Button> : null}</div>
          </motion.article>
        ))}
        {!p.loading && p.rows.length === 0 ? <p className="px-1.5 py-4 text-center text-[12px] text-[var(--muted)]">Nothing here.</p> : null}
      </div>
      {p.hasMore ? <Button size="sm" variant="ghost" className="mt-2" busy={p.loadingMore} onClick={p.loadMore}>Load more</Button> : null}
    </section>
  );
}

function List({ kind }: { kind: 'story' | 'bhakti' }) {
  const [view, setView] = useState<'table' | 'board'>(new URLSearchParams(location.search).get('view') === 'board' ? 'board' : 'table');
  const me = useMe().data;
  const qc = useQueryClient();
  const toast = useToast();
  const [qs, setQs] = useState('');
  const [status, setStatus] = useState('');
  const [issue, setIssue] = useState('');
  const [hist, setHist] = useState<string | null>(null);
  const [change, setChange] = useState<{ rows: Item[]; to: string } | null>(null);
  const dq = useDebounced(qs);
  const p = usePaged<Item>(['content', kind, dq, status, issue], (c) => api.contentItems(kind, { q: dq, status, issue }, c) as Promise<{ items: Item[]; total: number; next: number | null }>);
  const issueOpts = [{ value: '', label: 'Any issue' }, ...Array.from(new Set(p.rows.flatMap((r) => r.issues))).sort().map((i) => ({ value: i, label: title(i) }))];
  if (issue && !issueOpts.some((o) => o.value === issue)) issueOpts.push({ value: issue, label: title(issue) });
  const cols: Column<Item>[] = [
    { key: 'title', header: 'Title', cell: (r) => <span className="font-medium">{r.title ?? r.id}</span>, csv: (r) => r.title },
    { key: 'cat', header: kind === 'story' ? 'Region' : 'Category', cell: (r) => title('region' in r ? r.region : r.category), csv: (r) => ('region' in r ? r.region : r.category) },
    { key: 'status', header: 'Status', cell: (r) => <Badge tone={sTone(r.status)} dot>{title(r.status)}</Badge>, csv: (r) => r.status },
    ...(kind === 'bhakti' ? [{ key: 'audio', header: 'Audio', cell: (r: Item) => ('audio' in r ? `${r.audio} (${r.audio_licensed} licensed)` : ''), csv: (r: Item) => ('audio' in r ? r.audio : '') } satisfies Column<Item>] : []),
    { key: 'issues', header: 'Issues', cell: (r) => (r.issues.length ? <Badge tone="warn">{r.issues.length} · {title(r.issues[0] ?? '')}</Badge> : <Badge tone="ok">clean</Badge>), csv: (r) => r.issues.join('; ') },
    { key: 'updated', header: 'Updated', cell: (r) => ago(r.updated_at), csv: (r) => r.updated_at },
    { key: 'h', header: '', cell: (r) => <button aria-label="History" onClick={(e) => { e.stopPropagation(); setHist(r.id); }} className="text-[var(--muted)] hover:text-saffron-600"><History className="size-4" /></button> },
  ];
  const write = me?.can.contentWrite;
  const board = (
    <div className="grid gap-4 p-4 lg:grid-cols-3">{COLS.map((c) => <BoardColumn key={c.key} kind={kind} status={c.key} label={c.label} hint={c.hint} canWrite={!!write} onMove={(item, to) => setChange({ rows: [item], to })} />)}</div>
  );
  return (
    <Panel pad={false}>
      <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] p-3"><Segmented label="View" value={view} onChange={setView} options={[{ value: 'table', label: 'Table' }, { value: 'board', label: 'Approval board' }]} /></div>
      {view === 'board' ? board : null}
      <div className={view === 'board' ? 'hidden' : 'flex flex-wrap gap-2 border-b border-[var(--line)] p-3'}>
        <SearchInput className="w-56" value={qs} onChange={setQs} placeholder="Search by English title" />
        <Select label="Status" value={status} onChange={setStatus} options={STATUSES} />
        <Select label="Issue" value={issue} onChange={setIssue} options={issueOpts} />
      </div>
      {view === 'table' ? <DataTable id={`content-${kind}`} columns={cols} rows={p.rows} total={p.total} loading={p.loading} error={p.error} onRetry={p.refetch} hasMore={!!p.hasMore} loadingMore={p.loadingMore} onLoadMore={p.loadMore} rowKey={(r) => r.id} selectable={!!write} exportName={`${kind}-items`}
        bulk={(sel) => (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setChange({ rows: sel, to: 'review' })}>Send to review</Button>
            <Button size="sm" variant="primary" onClick={() => setChange({ rows: sel, to: 'published' })}>Publish</Button>
            <Button size="sm" variant="ghost" onClick={() => setChange({ rows: sel, to: 'draft' })}>Back to draft</Button>
          </div>
        )} /> : null}
      <History_ kind={kind} id={hist} onClose={() => setHist(null)} />
      <ConfirmDialog open={!!change} onClose={() => setChange(null)} title={`Move ${change?.rows.length ?? 0} item(s) to ${change?.to}?`} body="Each change keeps the old value so it can be reversed from the history, and is written to the audit trail. Items that fail a rule (for example unverified text) are refused and reported." confirmLabel="Apply"
        onConfirm={async (reason) => {
          const out = { ok: 0, bad: [] as string[] };
          for (const r of change!.rows) { try { await api.setContentStatus(kind, r.id, change!.to, reason); out.ok += 1; } catch (e) { out.bad.push(`${r.title ?? r.id}: ${e instanceof Error ? e.message : 'failed'}`); } }
          void qc.invalidateQueries({ queryKey: ['content'] }); void qc.invalidateQueries({ queryKey: ['content-board'] }); void qc.invalidateQueries({ queryKey: ['content-stats'] });
          toast(out.bad.length ? 'bad' : 'ok', out.bad.length ? `${out.ok} changed, ${out.bad.length} refused: ${out.bad[0]}` : `${out.ok} changed`);
        }} />
    </Panel>
  );
}

function useStats() { return useQuery({ queryKey: ['content-stats'], queryFn: api.contentStats }); }
const langRow = (l: Record<string, number>, total: number) => (['en', 'hi', 'gu', 'hinglish'] as const).map((k) => ({ k, n: l[k] ?? 0, p: pct(l[k] ?? 0, total) }));

export function Shravan() {
  const q = useStats();
  const s = q.data?.stories;
  return (
    <>
      <PageHeader module="shravan" title="Brij Shravan" sub="Stories, their translations, review state and listening." />
      <Stagger className="mb-5 space-y-5">
        <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi loading={q.isPending} label="Stories" value={s?.total ?? null} />
          <Kpi loading={q.isPending} label="Published" value={s?.byStatus.published ?? 0} />
          <Kpi loading={q.isPending} label="In review" value={s?.byStatus.review ?? 0} />
          <Kpi loading={q.isPending} label="Reviewed by a person" value={s ? pct(s.reviewed, s.total) : null} format={(n) => `${n}%`} />
          <Kpi loading={q.isPending} label="Plays" value={s ? s.plays : null} hint={s ? `${num(s.completes)} finished` : undefined} unavailable="no play events yet" />
        </section>
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Translation coverage"><TranslationMatrix title={s?.langs.title} body={s?.langs.body} total={s?.total ?? 0} /></Panel>
          <Panel title="Most played">{s?.topPlayed.length ? <Bars data={s.topPlayed.map((t) => ({ name: t.title, value: t.plays }))} /> : <p className="text-[13px] text-[var(--muted)]">No plays recorded yet. Plays are counted once the app sends usage events.</p>}</Panel>
        </div>
      </Stagger>
      <List kind="story" />
    </>
  );
}

function TranslationMatrix({ title: t, body, total }: { title?: Record<string, number>; body?: Record<string, number>; total: number }) {
  if (!t || !body) return <Skeleton className="h-32 w-full" />;
  return (
    <table className="w-full text-[13px]"><thead><tr className="text-left text-[11px] uppercase tracking-wide text-[var(--muted)]"><th className="pb-2">Language</th><th>Title</th><th>Script</th></tr></thead>
      <tbody>{langRow(t, total).map((r, i) => { const b = langRow(body, total)[i]!; return (
        <tr key={r.k}><td className="py-1.5">{{ en: 'English', hi: 'Hindi', gu: 'Gujarati', hinglish: 'Hinglish' }[r.k]}</td>
          <td className="w-1/3 pr-4"><Progress value={r.p} tone={(r.p ?? 0) >= 95 ? 'ok' : 'warn'} /><span className="text-[11px] text-[var(--muted)]">{r.n}/{total}</span></td>
          <td className="w-1/3"><Progress value={b.p} tone={(b.p ?? 0) >= 95 ? 'ok' : 'warn'} /><span className="text-[11px] text-[var(--muted)]">{b.n}/{total}</span></td></tr>); })}</tbody></table>
  );
}

export function Bhakti() {
  const q = useStats();
  const b = q.data?.bhakti;
  return (
    <>
      <PageHeader module="bhakti" title="Bhakti Sangrah" sub="Compositions, text verification, audio licensing and plays." />
      <Stagger className="mb-5 space-y-5">
        <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi loading={q.isPending} label="Compositions" value={b?.total ?? null} />
          <Kpi loading={q.isPending} label="Published" value={b?.byStatus.published ?? 0} />
          <Kpi loading={q.isPending} label="Text verified" value={b ? pct(b.textVerified, b.total) : null} format={(n) => `${n}%`} />
          <Kpi loading={q.isPending} label="With audio" value={b ? pct(b.withAudio, b.total) : null} format={(n) => `${n}%`} hint={b ? `${b.audioLicensed} of ${b.audioTotal} tracks licensed` : undefined} />
          <Kpi loading={q.isPending} label="Plays" value={b && b.plays > 0 ? b.plays : null} unavailable="no play events yet" />
        </section>
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="By category">{b ? <Bars data={b.byCategory.map((c) => ({ name: title(c.category), value: c.n }))} /> : null}</Panel>
          <Panel title="By deity">{b ? <Bars data={b.byDeity.slice(0, 8).map((c) => ({ name: title(c.deity), value: c.n }))} /> : null}</Panel>
        </div>
      </Stagger>
      <List kind="bhakti" />
    </>
  );
}

export function ContentOverview() {
  const q = useStats();
  const s = q.data?.stories;
  const b = q.data?.bhakti;
  return (
    <>
      <PageHeader module="content" title="Content Operations" sub="One place to see what needs work across stories and bhakti, with every change reversible." />
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <Stagger className="space-y-5">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi loading={q.isPending} label="Stories in review" value={s?.byStatus.review ?? 0} />
            <Kpi loading={q.isPending} label="Bhakti in review" value={b?.byStatus.review ?? 0} />
            <Kpi loading={q.isPending} label="Bhakti text unverified" value={b ? b.total - b.textVerified : null} hint="cannot be published" />
            <Kpi loading={q.isPending} label="Bhakti without audio" value={b ? b.total - b.withAudio : null} />
          </section>
          <Panel title="Story translations"><TranslationMatrix title={s?.langs.title} body={s?.langs.body} total={s?.total ?? 0} /></Panel>
          <Panel title="Where to work"><p className="text-[13px] text-[var(--muted)]">Open Brij Shravan or Bhakti Sangrah, filter by an issue such as “No Gujarati script” or “No audio”, select rows and change their status. Every change is saved with a reason in the history of the item, where you can see the previous value and set it back. Places are quality-checked on the Yatra & Places page.</p></Panel>
        </Stagger>
      )}
    </>
  );
}
