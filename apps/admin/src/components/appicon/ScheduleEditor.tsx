import { AlertTriangle, Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Button, Drawer, TextField, cx } from '../../ds/ui.tsx';
import { draftProblem, findConflict, formatIst, istToMs, MAX_WINDOW_DAYS, restoreAfter, type Draft, type DraftProblem } from '../../lib/app-icons.ts';
import type { IconCatalogueRow, IconScheduleRow, IconSettings } from '../../lib/types.ts';
import { IconArt } from './IconArt.tsx';

const PROBLEM: Record<Exclude<DraftProblem, null>, string> = {
  name: 'Give the festival a name (at least 2 letters).', icon: 'Choose an icon.', dates: 'Enter both dates.', order: 'The end must be after the start.', length: `A schedule can run at most ${MAX_WINDOW_DAYS} days.`,
};

export interface EditorValue extends Draft { id: string | null }

/** Create or edit one festival window. Nothing is sent from here: "Save draft" / "Publish" hand the values to the page, which asks for a reason first. */
export function ScheduleEditor({ open, value, schedules, catalogue, settings, onClose, onSubmit, onPreview }: {
  open: boolean; value: EditorValue; schedules: readonly IconScheduleRow[]; catalogue: readonly IconCatalogueRow[]; settings: IconSettings;
  onClose: () => void; onSubmit: (v: EditorValue, published: boolean) => void; onPreview: (icon: string) => void;
}) {
  return (
    <Drawer open={open} onClose={onClose} width={520} title={value.id ? 'Edit festival schedule' : 'New festival schedule'} subtitle="Dates are Indian Standard Time (IST)">
      {open ? <Form key={value.id ?? 'new'} initial={value} {...{ schedules, catalogue, settings, onClose, onSubmit, onPreview }} /> : null}
    </Drawer>
  );
}

function Form({ initial, schedules, catalogue, settings, onClose, onSubmit, onPreview }: Omit<Parameters<typeof ScheduleEditor>[0], 'open' | 'value'> & { initial: EditorValue }) {
  const [v, setV] = useState<EditorValue>(initial);
  const choices = useMemo(() => [...catalogue].filter((c) => c.available || c.id === initial.icon).sort((a, b) => (a.category === b.category ? 0 : a.category === 'festival' ? -1 : 1)), [catalogue, initial.icon]);
  const problem = draftProblem(v);
  const conflict = findConflict(v, schedules, v.id ?? undefined);
  const after = restoreAfter(settings, catalogue);
  const afterName = after ? catalogue.find((c) => c.id === after)?.name ?? after : 'the built-in icon';
  const pick = (c: IconCatalogueRow) => {
    setV((x) => ({ ...x, icon: c.id, festival: x.festival.trim() === '' || catalogue.some((k) => k.name === x.festival) ? (c.category === 'festival' ? c.name : x.festival) : x.festival }));
    onPreview(c.id);
  };
  const dur = !Number.isNaN(istToMs(v.startsLocal)) && !Number.isNaN(istToMs(v.endsLocal)) ? (istToMs(v.endsLocal) - istToMs(v.startsLocal)) / 86400000 : null;
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-[12px] font-medium">Icon <span className="font-normal text-[var(--muted)]">· festival icons first</span></legend>
        <div role="radiogroup" aria-label="Icon" className="grid grid-cols-6 gap-2">
          {choices.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={v.icon === c.id} aria-label={c.name} title={c.name} onClick={() => pick(c)} className={cx('relative rounded-[24%] p-0.5 outline-none transition focus-visible:ring-2 focus-visible:ring-saffron-400', v.icon === c.id ? 'ring-2 ring-saffron-500' : 'opacity-80 hover:opacity-100')}>
              <IconArt id={c.id} />
              {v.icon === c.id ? <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-saffron-500 text-white"><Check className="size-2.5" strokeWidth={3} /></span> : null}
            </button>
          ))}
        </div>
      </fieldset>
      <TextField label="Festival name" value={v.festival} maxLength={80} onChange={(e) => setV({ ...v, festival: e.target.value })} placeholder="For example Holi" />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Starts (IST)" type="datetime-local" value={v.startsLocal} onChange={(e) => setV({ ...v, startsLocal: e.target.value })} />
        <TextField label="Ends (IST)" type="datetime-local" value={v.endsLocal} onChange={(e) => setV({ ...v, endsLocal: e.target.value })} />
      </div>
      {dur !== null && dur > 0 ? <p className="text-[12px] text-[var(--muted)]">Runs {dur >= 2 ? `${Math.round(dur * 10) / 10} days` : `${Math.round(dur * 24)} hours`} · {formatIst(istToMs(v.startsLocal), { time: true })} to {formatIst(istToMs(v.endsLocal), { time: true })}</p> : null}
      <div className="flex items-center gap-2 rounded-lg bg-ink-50 p-3 text-[12px] dark:bg-white/5"><IconArt id={after} size={28} /><p>When this ends, phones go back to <b>{afterName}</b> (the pinned icon, else the default icon). Change that in Default icon.</p></div>
      {problem ? <p role="alert" className="flex items-start gap-1.5 text-[12.5px] text-warn"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />{PROBLEM[problem]}</p> : null}
      {conflict ? (
        <p role="alert" className="flex items-start gap-1.5 rounded-lg border border-bad/30 bg-bad/8 p-3 text-[12.5px] text-bad"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>Conflicts with the published schedule <b>{conflict.festival}</b> ({conflict.startsIst} to {conflict.endsIst} IST). Two published schedules cannot overlap: change the dates, or save this one as a draft.</span></p>
      ) : null}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--line)] pt-4">
        <Badge tone="mute">A reason is asked next</Badge>
        <Button onClick={onClose}>Cancel</Button>
        <Button disabled={!!problem} onClick={() => onSubmit(v, false)}>Save as draft</Button>
        <Button variant="primary" disabled={!!problem || !!conflict} onClick={() => onSubmit(v, true)}>Publish</Button>
      </div>
    </div>
  );
}
