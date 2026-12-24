import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { CalendarClock, EyeOff, History, Lock, Pin, Power, RotateCcw, Sparkles, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { IconArt } from '../components/appicon/IconArt.tsx';
import { PhoneMockup } from '../components/appicon/PhoneMockup.tsx';
import { ScheduleEditor, type EditorValue } from '../components/appicon/ScheduleEditor.tsx';
import { ScheduleViews } from '../components/appicon/ScheduleViews.tsx';
import { PageHeader, Stagger } from '../components/Page.tsx';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Panel, Select, Skeleton, Tabs, cx, useToast } from '../ds/ui.tsx';
import { useMe } from '../hooks/queries.ts';
import { api } from '../lib/api.ts';
import { canEditIcons, countdown, defaultDraft, formatIst, istToMs, msToIstInput, nextUpcoming, statusOf, wouldApply } from '../lib/app-icons.ts';
import { ago } from '../lib/format.ts';
import type { AppIconsAdmin, AuditRow, IconCatalogueRow, IconCategory, IconScheduleRow } from '../lib/types.ts';

type Ask =
  | { kind: 'remote'; enable: boolean }
  | { kind: 'active'; id: string | null }
  | { kind: 'default'; id: string | null }
  | { kind: 'available'; id: string; available: boolean }
  | { kind: 'delete'; row: IconScheduleRow }
  | { kind: 'schedule'; value: EditorValue; published: boolean };

const COLLECTIONS: { category: IconCategory; title: string; blurb: string }[] = [
  { category: 'signature', title: 'Signature Collection', blurb: 'Everyday icons that stay close to the brand.' },
  { category: 'festival', title: 'Festival Collection', blurb: 'One icon for each sacred celebration of Braj.' },
];

export function AppIconStudio() {
  const me = useMe().data;
  const canEdit = canEditIcons(me?.role);
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['appIcons'], queryFn: api.appIcons, refetchOnWindowFocus: true });
  const pub = useQuery({ queryKey: ['appIconPublic'], queryFn: api.appIconPublic });
  const audit = useQuery({ queryKey: ['appIconAudit'], queryFn: api.iconAudit, enabled: !!me?.can.audit });
  const [tab, setTab] = useState<'gallery' | 'schedules'>('gallery');
  const [preview, setPreview] = useState<string | null | undefined>(undefined);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [editor, setEditor] = useState<EditorValue | null>(null);
  const [nowMs] = useState(() => Date.now());

  const data = q.data;
  const refresh = async () => { await Promise.all(['appIcons', 'appIconPublic', 'appIconAudit'].map((k) => qc.invalidateQueries({ queryKey: [k] }))); };
  const nameOf = (id: string | null | undefined) => (id ? data?.catalogue.find((c) => c.id === id)?.name ?? id : 'Default (brand icon)');

  const effective = useMemo(() => {
    if (!data) return null;
    const server = pub.data;
    if (server?.enabled) return { icon: server.icon, source: server.source, festival: server.festival, live: true };
    const w = wouldApply(data, nowMs);
    return { icon: w.icon, source: w.source, festival: w.festival, live: false };
  }, [data, pub.data, nowMs]);

  if (q.isError) return <><PageHeader module="appicon" title="App Icon Studio" /><ErrorState error={q.error} onRetry={() => void q.refetch()} /></>;
  const shown = preview === undefined ? effective?.icon ?? null : preview;
  const next = data ? nextUpcoming(data.schedules, nowMs) : null;
  const settingsWith = (o: Partial<{ enabled: boolean; active: string | null; default: string | null }>) => ({ enabled: data!.settings.remoteEnabled, active: data!.settings.activeIcon, default: data!.settings.defaultIcon, ...o });

  const openEditor = (v: EditorValue) => { setEditor(v); setTab('schedules'); };
  const newSchedule = (day?: string, icon = '') => {
    const d = defaultDraft(nowMs, icon);
    const c = data?.catalogue.find((k) => k.id === icon);
    const dates = day ? { startsLocal: `${day}T00:00`, endsLocal: `${msToIstInput(istToMs(`${day}T00:00`) + 2 * 86400000).slice(0, 10)}T00:00` } : null;
    openEditor({ id: null, ...d, ...dates, festival: c?.category === 'festival' ? c.name : '' });
  };
  const editSchedule = (s: IconScheduleRow) => openEditor({ id: s.id, festival: s.festival, icon: s.icon, startsLocal: s.startsIst.replace(' ', 'T'), endsLocal: s.endsIst.replace(' ', 'T') });

  const confirm = (() => {
    if (!ask || !data) return null;
    switch (ask.kind) {
      case 'remote': {
        const w = wouldApply(data, nowMs);
        return ask.enable
          ? { title: 'Turn remote icon switching ON?', label: 'Turn on', danger: false, body: <>Phones that have <b>Follow Brij</b> turned on will start taking their icon from this studio: right now that means <b>{nameOf(w.icon)}</b>{w.festival ? ` (${w.festival})` : ''}. People who have not turned Follow on are not affected. Published schedules start running on their own.</> }
          : { title: 'Turn remote icon switching OFF?', label: 'Turn off', danger: true, body: <>Phones stop following this studio. An icon that Follow Brij had set is taken back to the default the next time the app opens. Icons people chose themselves stay.</> };
      }
      case 'active': return ask.id
        ? { title: `Pin “${nameOf(ask.id)}” as the active icon?`, label: 'Set active', danger: false, body: <>The pinned icon is what Follow Brij phones show whenever no festival is live, and what they return to after a festival.{data.settings.remoteEnabled ? <> <b>Remote switching is ON, so this reaches phones.</b></> : ' Remote switching is off, so no phone changes yet.'}</> }
        : { title: 'Clear the pinned icon?', label: 'Clear', danger: false, body: 'Between festivals, phones will show the default icon instead.' };
      case 'default': return { title: ask.id ? `Make “${nameOf(ask.id)}” the default icon?` : 'Use the built-in brand icon as the default?', label: 'Set default', danger: false, body: <>The default icon is the fallback when nothing is pinned or scheduled.{data.settings.remoteEnabled ? <> <b>Remote switching is ON, so this can reach phones.</b></> : ' Remote switching is off, so no phone changes yet.'}</> };
      case 'available': return ask.available
        ? { title: `Enable “${nameOf(ask.id)}”?`, label: 'Enable', danger: false, body: 'The icon can be pinned, made default and scheduled again.' }
        : { title: `Disable “${nameOf(ask.id)}”?`, label: 'Disable', danger: true, body: 'Phones will never be sent this icon: a live schedule for it is skipped and the next rule applies. Existing schedules are kept.' };
      case 'delete': return { title: `Delete the “${ask.row.festival}” schedule?`, label: 'Delete', danger: true, body: ask.row.status === 'live' ? <b>This window is live right now. Deleting it returns phones to the fallback icon at their next check.</b> : 'It is removed for good; the audit trail keeps a record.' };
      case 'schedule': return { title: ask.published ? `Publish “${ask.value.festival.trim()}”?` : `Save “${ask.value.festival.trim()}” as a draft?`, label: ask.published ? 'Publish' : 'Save draft', danger: false, body: <>{nameOf(ask.value.icon)} · {ask.value.startsLocal.replace('T', ' ')} to {ask.value.endsLocal.replace('T', ' ')} IST.{ask.published ? (data.settings.remoteEnabled ? ' Published, it runs automatically.' : ' Published, but remote switching is off, so it will not run until you turn it on.') : ' A draft is never sent to phones.'}</> };
    }
  })();

  async function run(reason: string) {
    if (!ask) return;
    switch (ask.kind) {
      case 'remote': await api.setIconSettings(settingsWith({ enabled: ask.enable }), reason); break;
      case 'active': await api.setIconSettings(settingsWith({ active: ask.id }), reason); break;
      case 'default': await api.setIconSettings(settingsWith({ default: ask.id }), reason); break;
      case 'available': await api.setIconAvailable(ask.id, ask.available, reason); break;
      case 'delete': await api.deleteIconSchedule(ask.row.id, reason); break;
      case 'schedule': {
        const v = ask.value;
        await api.saveIconSchedule({ id: v.id, festival: v.festival.trim(), icon: v.icon, startsIst: v.startsLocal.replace('T', ' '), endsIst: v.endsLocal.replace('T', ' '), published: ask.published }, reason);
        setEditor(null);
        break;
      }
    }
    await refresh();
    toast('ok', ask.kind === 'schedule' ? (ask.published ? 'Schedule published' : 'Draft saved') : 'Saved');
  }

  return (
    <>
      <PageHeader module="appicon" title="App Icon Studio" sub="Choose the launcher icon that Brij phones show: pin one, set the fallback, and plan festival icons in Indian Standard Time." actions={!canEdit && data ? <Badge tone="warn"><Lock className="mr-1 inline size-3" />View only</Badge> : undefined} />
      <Stagger className="space-y-5">
        {/* ------------------------------------------------------------ overview */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Overview">
          <Panel className="relative overflow-hidden" id="active-icon">
            <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-saffron-400/20 blur-3xl" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Active icon</p>
            {!data || !effective ? <Skeleton className="mt-3 h-40 w-full" /> : (
              <div className="relative mt-3 flex flex-col items-center gap-3 text-center">
                <motion.div key={effective.icon ?? 'default'} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }} className="rounded-[22.4%] shadow-[0_18px_40px_-14px_rgba(176,90,20,0.55)]"><IconArt id={effective.icon} size={148} alt={nameOf(effective.icon)} /></motion.div>
                <div><p className="text-[15px] font-semibold">{nameOf(effective.icon)}</p>
                  <p className="mt-1 flex flex-wrap justify-center gap-1">
                    {effective.live ? <Badge tone="ok" dot>Live on phones</Badge> : <Badge tone="warn">Switching is off</Badge>}
                    <Badge tone="brand">{effective.source === 'schedule' ? `Festival${effective.festival ? ` · ${effective.festival}` : ''}` : effective.source === 'pinned' ? 'Pinned' : 'Default'}</Badge></p></div>
                {!effective.live ? <p className="text-[11.5px] leading-snug text-[var(--muted)]">Phones keep their own icon right now. This is what Follow Brij phones would get once switching is on.</p> : null}
                {canEdit && data.settings.activeIcon ? <Button size="sm" variant="ghost" icon={<RotateCcw className="size-3" />} onClick={() => setAsk({ kind: 'active', id: null })}>Clear pinned icon</Button> : null}
              </div>
            )}
          </Panel>

          <Panel title="Default icon" aside={<Star className="size-4 text-saffron-500" aria-hidden />}>
            {!data ? <Skeleton className="h-36 w-full" /> : (
              <div className="flex flex-col items-center gap-3 text-center">
                <IconArt id={data.settings.defaultIcon} size={96} className="shadow-lg" alt={nameOf(data.settings.defaultIcon)} />
                <div><p className="text-[14px] font-semibold">{nameOf(data.settings.defaultIcon)}</p><p className="text-[11.5px] text-[var(--muted)]">Shown when nothing is pinned or scheduled, and after a festival ends.</p></div>
                {canEdit ? (
                  <div className="flex w-full items-end gap-2"><div className="min-w-0 flex-1"><Select label="Change default icon" value={data.settings.defaultIcon ?? ''} onChange={(v) => setAsk({ kind: 'default', id: v || null })} options={[{ value: '', label: 'Built-in brand icon' }, ...data.catalogue.filter((c) => c.available || c.id === data.settings.defaultIcon).map((c) => ({ value: c.id, label: c.name }))]} /></div></div>
                ) : null}
              </div>
            )}
          </Panel>

          <Panel title="Remote switching" aside={<Power className="size-4 text-saffron-500" aria-hidden />}>
            {!data ? <Skeleton className="h-36 w-full" /> : (
              <div className="flex h-full flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div><p className="text-[22px] font-semibold leading-none">{data.settings.remoteEnabled ? 'On' : 'Off'}</p><p className="mt-1 text-[11.5px] text-[var(--muted)]">updated {ago(data.settings.updatedAt)}</p></div>
                  <button role="switch" aria-checked={data.settings.remoteEnabled} aria-label="Remote icon switching" disabled={!canEdit} onClick={() => setAsk({ kind: 'remote', enable: !data.settings.remoteEnabled })} className={cx('relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50', data.settings.remoteEnabled ? 'bg-saffron-500' : 'bg-ink-300')}><span className={cx('absolute top-0.5 size-6 rounded-full bg-white shadow transition-all', data.settings.remoteEnabled ? 'left-[22px]' : 'left-0.5')} /></button>
                </div>
                <p className="text-[12px] leading-snug text-[var(--muted)]">{data.settings.remoteEnabled ? 'Phones with Follow Brij on are following this studio: the live festival, else the pinned icon, else the default.' : 'Off: phones ignore this studio and keep whatever icon they have. Nothing here reaches anyone yet.'}</p>
                {!canEdit ? <p className="text-[11.5px] text-warn">Your role can view this but not change it.</p> : null}
              </div>
            )}
          </Panel>

          <Panel title="Upcoming festival" aside={<CalendarClock className="size-4 text-saffron-500" aria-hidden />}>
            {!data ? <Skeleton className="h-36 w-full" /> : next ? (
              <button onClick={() => { setTab('schedules'); setPreview(next.icon); }} className="flex w-full flex-col items-center gap-3 text-center">
                <IconArt id={next.icon} size={96} className="shadow-lg" alt={nameOf(next.icon)} />
                <div><p className="text-[14px] font-semibold">{next.festival}</p><p className="text-[12px] text-[var(--muted)]">{formatIst(Date.parse(next.startsAt), { time: true })}</p><Badge tone="info">starts {countdown(Date.parse(next.startsAt), nowMs)}</Badge></div>
              </button>
            ) : (
              <div className="flex flex-col items-center gap-2 py-4 text-center"><Sparkles className="size-8 text-ink-300" aria-hidden /><p className="text-[13px] font-medium">Nothing scheduled</p><p className="text-[11.5px] text-[var(--muted)]">Published festival windows appear here.</p>{canEdit ? <Button size="sm" onClick={() => newSchedule()}>Plan a festival</Button> : null}</div>
            )}
          </Panel>
        </section>

        {/* ------------------------------------------------------------ gallery / schedules + live preview */}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <Panel>
            <Tabs label="App Icon Studio sections" value={tab} onChange={setTab} tabs={[{ value: 'gallery', label: 'Icon gallery', count: data?.catalogue.length }, { value: 'schedules', label: 'Festival schedules', count: data?.schedules.length }]} />
            <div className="pt-5">
              {!data ? <div className="grid grid-cols-2 gap-4 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-[3/4]" />)}</div>
                : tab === 'gallery' ? <Gallery data={data} canEdit={canEdit} nowMs={nowMs} previewId={shown} onPreview={setPreview} onAsk={setAsk} onSchedule={(id) => newSchedule(undefined, id)} />
                : <ScheduleViews schedules={data.schedules} catalogue={data.catalogue} settings={data.settings} nowMs={nowMs} canEdit={canEdit} onEdit={editSchedule} onDelete={(row) => setAsk({ kind: 'delete', row })} onNew={(d) => newSchedule(d)} onPreview={setPreview} />}
            </div>
          </Panel>
          <div className="xl:sticky xl:top-4 xl:self-start">
            <Panel title="Live preview" aside={<Badge tone="mute"><EyeOff className="mr-1 inline size-3" />Preview only</Badge>}>
              <PhoneMockup icon={shown} name="Mera Brij" />
              <div className="mt-3 flex items-center justify-between gap-2 text-[12px]"><span className="truncate font-medium">{nameOf(shown)}</span>{preview !== undefined ? <Button size="sm" variant="ghost" onClick={() => setPreview(undefined)}>Show active icon</Button> : null}</div>
            </Panel>
          </div>
        </div>

        {/* ------------------------------------------------------------ audit */}
        <Panel title={<span className="flex items-center gap-2"><History className="size-4 text-saffron-500" aria-hidden />Recent changes</span>}>
          {!me?.can.audit ? <p className="text-[13px] text-[var(--muted)]">The audit history is visible to Super Admin and Support. Every change here is recorded in it with its reason.</p>
            : audit.isError ? <ErrorState error={audit.error} onRetry={() => void audit.refetch()} />
            : audit.isPending ? <Skeleton className="h-20 w-full" />
            : audit.data.length === 0 ? <EmptyState title="No changes yet" body="Changes made in this studio will be listed here with who made them and why." />
            : <ul className="divide-y divide-[var(--line)]">{audit.data.map((r) => <AuditItem key={r.id} r={r} />)}</ul>}
        </Panel>
      </Stagger>

      {data ? <ScheduleEditor open={!!editor} value={editor ?? { id: null, ...defaultDraft(nowMs) }} schedules={data.schedules} catalogue={data.catalogue} settings={data.settings} onClose={() => setEditor(null)} onPreview={setPreview} onSubmit={(value, published) => setAsk({ kind: 'schedule', value, published })} /> : null}
      <ConfirmDialog open={!!ask && !!confirm} onClose={() => setAsk(null)} title={confirm?.title ?? ''} body={confirm?.body} confirmLabel={confirm?.label ?? 'Confirm'} danger={confirm?.danger} onConfirm={run} />
    </>
  );
}

function Gallery({ data, canEdit, nowMs, previewId, onPreview, onAsk, onSchedule }: {
  data: AppIconsAdmin; canEdit: boolean; nowMs: number; previewId: string | null; onPreview: (id: string) => void; onAsk: (a: Ask) => void; onSchedule: (id: string) => void;
}) {
  return (
    <div className="space-y-8">
      {COLLECTIONS.map((col) => {
        const rows = data.catalogue.filter((c) => c.category === col.category);
        return (
          <section key={col.category} aria-label={col.title}>
            <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><div><h2 className="text-[15px] font-semibold tracking-tight">{col.title}</h2><p className="text-[12px] text-[var(--muted)]">{col.blurb}</p></div><Badge tone="brand">{rows.length} icons</Badge></header>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-4">{rows.map((c) => <IconCard key={c.id} c={c} data={data} canEdit={canEdit} nowMs={nowMs} previewed={previewId === c.id} onPreview={onPreview} onAsk={onAsk} onSchedule={onSchedule} />)}</div>
          </section>
        );
      })}
    </div>
  );
}

function IconCard({ c, data, canEdit, nowMs, previewed, onPreview, onAsk, onSchedule }: {
  c: IconCatalogueRow; data: AppIconsAdmin; canEdit: boolean; nowMs: number; previewed: boolean; onPreview: (id: string) => void; onAsk: (a: Ask) => void; onSchedule: (id: string) => void;
}) {
  const mine = data.schedules.filter((s) => s.icon === c.id);
  const live = mine.find((s) => statusOf(s, nowMs) === 'live');
  const upcoming = mine.filter((s) => statusOf(s, nowMs) === 'upcoming').sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  const isActive = data.settings.activeIcon === c.id;
  const isDefault = data.settings.defaultIcon === c.id;
  return (
    <motion.article whileHover={{ y: -3 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }} className={cx('overflow-hidden rounded-2xl border bg-[var(--panel)] shadow-[var(--shadow-card)]', previewed ? 'border-saffron-400 ring-2 ring-saffron-400/30' : 'border-[var(--line)]', !c.available && 'opacity-70')}>
      <button onClick={() => onPreview(c.id)} aria-label={`Preview ${c.name} on the phone`} aria-pressed={previewed} className="group relative block w-full bg-gradient-to-b from-saffron-400/10 to-transparent p-4 outline-none focus-visible:ring-2 focus-visible:ring-saffron-400">
        <IconArt id={c.id} alt={c.name} className="w-full shadow-[0_14px_28px_-12px_rgba(40,20,60,0.55)] transition duration-300 group-hover:scale-[1.03]" />
        <span className="absolute left-3 top-3 flex flex-wrap gap-1">
          {live ? <Chip><Badge tone="ok" dot>Live</Badge></Chip> : null}
          {isActive ? <Chip><Badge tone="brand"><Pin className="mr-0.5 inline size-3" />Active</Badge></Chip> : null}
          {isDefault ? <Chip><Badge tone="info"><Star className="mr-0.5 inline size-3" />Default</Badge></Chip> : null}
          {!live && upcoming ? <Chip><Badge tone="info">Scheduled</Badge></Chip> : null}
          {!c.available ? <Chip><Badge tone="bad">Disabled</Badge></Chip> : null}
        </span>
      </button>
      <div className="space-y-2.5 px-3 pb-3">
        <div><h3 className="truncate text-[13px] font-semibold">{c.name}</h3><p className="h-4 truncate text-[11.5px] text-[var(--muted)]">{live ? `Live until ${formatIst(Date.parse(live.endsAt))}` : upcoming ? `${upcoming.festival} · ${formatIst(Date.parse(upcoming.startsAt))}` : c.category === 'festival' ? 'Not scheduled' : ' '}</p></div>
        {canEdit ? (
          <div className="grid grid-cols-2 gap-1.5">
            <Button size="sm" disabled={isActive || !c.available} onClick={() => onAsk({ kind: 'active', id: c.id })}>{isActive ? 'Active' : 'Set active'}</Button>
            <Button size="sm" disabled={isDefault || !c.available} onClick={() => onAsk({ kind: 'default', id: c.id })}>{isDefault ? 'Default' : 'Set default'}</Button>
            <Button size="sm" disabled={!c.available} onClick={() => onSchedule(c.id)}>Schedule…</Button>
            <Button size="sm" variant={c.available ? 'ghost' : 'primary'} onClick={() => onAsk({ kind: 'available', id: c.id, available: !c.available })}>{c.available ? 'Disable' : 'Enable'}</Button>
          </div>
        ) : null}
      </div>
    </motion.article>
  );
}

const Chip = ({ children }: { children: React.ReactNode }) => <span className="rounded-full bg-[var(--panel)] shadow-sm">{children}</span>;

const LABEL: Record<string, string> = { 'app_icon.settings': 'Settings changed', 'app_icon.availability': 'Availability changed', 'app_icon.schedule.create': 'Schedule created', 'app_icon.schedule.update': 'Schedule edited', 'app_icon.schedule.delete': 'Schedule deleted' };
function AuditItem({ r }: { r: AuditRow }) {
  const m = r.metadata as Record<string, unknown>;
  const detail = r.action === 'app_icon.settings' ? `switching ${m.enabled ? 'on' : 'off'} · active ${String(m.active ?? 'none')} · default ${String(m.default ?? 'built-in')}`
    : r.action === 'app_icon.availability' ? `${r.entity_id} ${m.available ? 'enabled' : 'disabled'}`
    : m.festival ? `${String(m.festival)} · ${String(m.icon ?? '')}` : '';
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-[13px]">
      <div className="min-w-0"><p className="font-medium">{LABEL[r.action] ?? r.action}{detail ? <span className="font-normal text-[var(--muted)]"> · {detail}</span> : null}</p><p className="text-[12px] text-[var(--muted)]">“{r.reason ?? 'no reason'}” · {r.actor}{r.actor_role ? ` (${r.actor_role})` : ''}</p></div>
      <time className="shrink-0 text-[12px] text-[var(--muted)]" dateTime={r.created_at} title={formatIst(Date.parse(r.created_at), { time: true })}>{ago(r.created_at)}</time>
    </li>
  );
}
