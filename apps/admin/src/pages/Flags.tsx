import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { ago } from '../lib/format.ts';
import type { FlagRow } from '../lib/types.ts';

function Switch({ on, disabled, onClick, label }: { on: boolean; disabled?: boolean; onClick: () => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onClick} className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'bg-emerald-500' : 'bg-ink-200 dark:bg-white/15'}`}>
      <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} className="absolute top-0.5 size-6 rounded-full bg-white shadow" style={{ left: on ? 22 : 2 }} />
    </button>
  );
}

export function Flags() {
  const qc = useQueryClient();
  const role = useQuery({ queryKey: ['overview'], queryFn: api.overview }).data?.role;
  const q = useQuery({ queryKey: ['flags'], queryFn: api.flags });
  const [pending, setPending] = useState<FlagRow | null>(null);
  const [reason, setReason] = useState('');
  const m = useMutation({
    mutationFn: (f: FlagRow) => api.setFlag(f.key, !f.enabled, reason),
    onSuccess: () => {
      setPending(null);
      setReason('');
      void qc.invalidateQueries({ queryKey: ['flags'] });
      void qc.invalidateQueries({ queryKey: ['audit'] });
    },
  });
  const owner = role === 'owner';

  function confirm(e: FormEvent) {
    e.preventDefault();
    if (pending) m.mutate(pending);
  }

  return (
    <>
      <PageHeader title="Feature flags" subtitle="Switches the app reads at start-up. Changing one is logged with your reason in the audit trail." />
      {!owner && role ? <p className="mb-4 flex items-center gap-2 text-sm text-ink-500"><ShieldCheck className="size-4" aria-hidden />You have view-only access. Owners can switch flags.</p> : null}
      <Card pad={false}>
        {q.isPending ? <div className="space-y-2 p-4">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
          : q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          : q.data.length === 0 ? <EmptyState title="No flags" />
          : (
            <ul className="divide-y divide-ink-100 dark:divide-white/5">
              {q.data.map((f) => (
                <li key={f.key} className="flex items-center gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-sm font-semibold">{f.key}</p>
                    <p className="truncate text-sm text-ink-500">{f.note ?? 'No note'}</p>
                  </div>
                  <span className="hidden text-xs text-ink-400 sm:block">changed {ago(f.updated_at)}</span>
                  <Badge tone={f.enabled ? 'green' : 'gray'} dot>{f.enabled ? 'On' : 'Off'}</Badge>
                  <Switch on={f.enabled} disabled={!owner} label={`${f.key} ${f.enabled ? 'on' : 'off'}`} onClick={() => { m.reset(); setPending(f); }} />
                </li>
              ))}
            </ul>
          )}
      </Card>

      <AnimatePresence>
        {pending ? (
          <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPending(null)}>
            <motion.form onSubmit={confirm} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Confirm flag change" initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-ink-900">
              <h2 className="text-lg font-semibold">Turn <span className="font-mono">{pending.key}</span> {pending.enabled ? 'off' : 'on'}?</h2>
              <p className="mt-1 text-sm text-ink-500">This affects everyone using the app. A short reason is required and is saved in the audit trail.</p>
              <label className="mt-4 block text-sm font-medium">Reason
                <input autoFocus required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-ink-200 bg-transparent px-3 outline-none focus:border-maroon-500 dark:border-white/15" />
              </label>
              {m.isError ? <p role="alert" className="mt-3 text-sm text-red-600">{m.error.message}</p> : null}
              <div className="mt-5 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
                <Button type="submit" busy={m.isPending}>Confirm</Button>
              </div>
            </motion.form>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
