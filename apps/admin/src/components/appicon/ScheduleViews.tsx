import { CalendarDays, ChevronLeft, ChevronRight, List, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Button, EmptyState, Segmented, type Tone } from '../../ds/ui.tsx';
import { countdown, formatIst, monthGrid, monthLabel, monthOf, restoreAfter, shiftMonth } from '../../lib/app-icons.ts';
import type { IconCatalogueRow, IconScheduleRow, IconSettings, ScheduleStatus } from '../../lib/types.ts';
import { IconArt } from './IconArt.tsx';

export const STATUS_TONE: Record<ScheduleStatus, { tone: Tone; label: string }> = {
  live: { tone: 'ok', label: 'Live now' }, upcoming: { tone: 'info', label: 'Upcoming' }, ended: { tone: 'mute', label: 'Expired' }, draft: { tone: 'warn', label: 'Draft' },
};
const BAR: Record<ScheduleStatus, string> = {
  live: 'bg-ok/85 text-white', upcoming: 'bg-saffron-500 text-white', ended: 'bg-ink-300 text-ink-800 dark:bg-white/20 dark:text-ink-100', draft: 'border border-dashed border-warn bg-warn/10 text-warn',
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface Props {
  schedules: readonly IconScheduleRow[];
  catalogue: readonly IconCatalogueRow[];
  settings: IconSettings;
  nowMs: number;
  canEdit: boolean;
  onEdit: (s: IconScheduleRow) => void;
  onDelete: (s: IconScheduleRow) => void;
  onNew: (dayIst?: string) => void;
  onPreview: (icon: string) => void;
}

export function ScheduleViews(p: Props) {
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented label="Schedule view" value={view} onChange={setView} options={[{ value: 'calendar', label: 'Calendar' }, { value: 'list', label: 'List' }]} />
        <p className="text-[12px] text-[var(--muted)]">All dates are Indian Standard Time (IST).</p>
        {p.canEdit ? <Button variant="primary" icon={<Plus className="size-3.5" />} onClick={() => p.onNew()}>New schedule</Button> : null}
      </div>
      {view === 'calendar' ? <Calendar {...p} /> : <ListView {...p} />}
    </div>
  );
}

function Calendar({ schedules, nowMs, canEdit, onEdit, onNew }: Props) {
  const [month, setMonth] = useState(() => monthOf(nowMs));
  const weeks = useMemo(() => monthGrid(month, schedules), [month, schedules]);
  const today = monthOf(nowMs) === month ? new Date(nowMs + 330 * 60000).toISOString().slice(0, 10) : '';
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--line)]">
      <div className="flex items-center justify-between border-b border-[var(--line)] bg-ink-50/60 px-3 py-2 dark:bg-white/4">
        <Button size="sm" variant="ghost" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} icon={<ChevronLeft className="size-4" />} />
        <div className="flex items-center gap-2"><CalendarDays className="size-4 text-saffron-500" aria-hidden /><h3 className="text-[13px] font-semibold">{monthLabel(month)}</h3>{month !== monthOf(nowMs) ? <Button size="sm" variant="ghost" onClick={() => setMonth(monthOf(nowMs))}>Today</Button> : null}</div>
        <Button size="sm" variant="ghost" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} icon={<ChevronRight className="size-4" />} />
      </div>
      <div className="grid grid-cols-7 border-b border-[var(--line)] text-center text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{WEEKDAYS.map((d) => <div key={d} className="py-1.5">{d}</div>)}</div>
      {weeks.map((w, wi) => (
        <div key={wi} className="relative grid min-h-[78px] grid-cols-7 border-b border-[var(--line)] last:border-b-0">
          {w.days.map((d) => (
            <button key={d.date} disabled={!canEdit} onClick={() => onNew(d.date)} aria-label={`New schedule starting ${d.date}`} className={`group border-r border-[var(--line)] p-1 text-left last:border-r-0 ${d.inMonth ? '' : 'bg-ink-50/50 text-[var(--muted)] dark:bg-white/3'} ${canEdit ? 'hover:bg-saffron-400/8' : ''}`}>
              <span className={`inline-grid size-5 place-items-center rounded-full text-[11px] ${d.date === today ? 'bg-saffron-500 font-semibold text-white' : ''}`}>{Number(d.date.slice(8))}</span>
            </button>
          ))}
          <div className="pointer-events-none absolute inset-x-0 top-7 grid grid-cols-7 gap-y-1 px-px">
            {w.bars.map((b) => (
              <button key={b.id} onClick={() => onEdit(b.row)} title={`${b.row.festival} · ${b.row.startsIst} to ${b.row.endsIst} IST`} style={{ gridColumn: `${b.startCol + 1} / span ${b.span}` }}
                className={`pointer-events-auto flex items-center gap-1 truncate px-1.5 py-0.5 text-left text-[10.5px] font-medium shadow-sm ${BAR[b.row.status]} ${b.startsHere ? 'rounded-l-md' : ''} ${b.endsHere ? 'rounded-r-md' : ''}`}>
                {b.startsHere ? <IconArt id={b.row.icon} size={14} className="shrink-0" /> : null}<span className="truncate">{b.row.festival}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3 border-t border-[var(--line)] px-3 py-2 text-[11px] text-[var(--muted)]">
        {(Object.keys(STATUS_TONE) as ScheduleStatus[]).map((s) => <span key={s} className="flex items-center gap-1.5"><span className={`inline-block h-2 w-4 rounded-sm ${BAR[s]}`} />{STATUS_TONE[s].label}</span>)}
        {canEdit ? <span className="ml-auto">Click a day to start a new schedule, or a strip to edit it.</span> : null}
      </div>
    </div>
  );
}

const GROUPS: { status: ScheduleStatus; title: string }[] = [{ status: 'live', title: 'Active' }, { status: 'upcoming', title: 'Upcoming' }, { status: 'draft', title: 'Drafts' }, { status: 'ended', title: 'Expired' }];

function ListView({ schedules, catalogue, settings, nowMs, canEdit, onEdit, onDelete, onNew, onPreview }: Props) {
  if (!schedules.length) return <EmptyState title="No festival schedules yet" body="Plan a festival icon: pick the icon, set the dates in IST, then save as a draft or publish." action={canEdit ? <Button variant="primary" onClick={() => onNew()}>New schedule</Button> : undefined} />;
  const after = restoreAfter(settings, catalogue);
  const nameOf = (id: string | null) => (id ? catalogue.find((c) => c.id === id)?.name ?? id : 'Built-in icon');
  return (
    <div className="space-y-5">
      {GROUPS.map((g) => {
        const rows = schedules.filter((s) => s.status === g.status).sort((a, b) => (g.status === 'ended' ? Date.parse(b.startsAt) - Date.parse(a.startsAt) : Date.parse(a.startsAt) - Date.parse(b.startsAt)));
        if (!rows.length) return null;
        return (
          <section key={g.status} aria-label={g.title}>
            <h3 className="mb-2 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--muted)]">{g.title}<span className="tnum rounded-full bg-ink-100 px-1.5 text-[10px] dark:bg-white/8">{rows.length}</span></h3>
            <ul className="space-y-2">
              {rows.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3">
                  <button onClick={() => onPreview(s.icon)} aria-label={`Preview ${s.festival} icon`} className="shrink-0 transition hover:scale-105"><IconArt id={s.icon} size={52} className="shadow-md" /></button>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[13px] font-semibold">{s.festival}<Badge tone={STATUS_TONE[s.status].tone} dot>{STATUS_TONE[s.status].label}</Badge></p>
                    <p className="text-[12px] text-[var(--muted)]">{formatIst(Date.parse(s.startsAt), { time: true })} → {formatIst(Date.parse(s.endsAt), { time: true })}{s.status === 'upcoming' ? ` · starts ${countdown(Date.parse(s.startsAt), nowMs)}` : s.status === 'live' ? ` · ends ${countdown(Date.parse(s.endsAt), nowMs)}` : ''}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[var(--muted)]">After it ends: <IconArt id={after} size={16} /> {nameOf(after)} {s.status === 'draft' ? '· not published, phones ignore it' : ''}</p>
                  </div>
                  {canEdit ? <div className="flex gap-1"><Button size="sm" icon={<Pencil className="size-3" />} onClick={() => onEdit(s)}>Edit</Button><Button size="sm" variant="ghost" aria-label={`Delete ${s.festival}`} icon={<Trash2 className="size-3.5" />} onClick={() => onDelete(s)} /></div> : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="flex items-center gap-1.5 text-[11.5px] text-[var(--muted)]"><List className="size-3.5" aria-hidden />Expired windows stay for your records; phones return to the pinned or default icon by themselves.</p>
    </div>
  );
}
