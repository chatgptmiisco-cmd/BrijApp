import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Check, DatabaseZap, Inbox, Loader2, Search, ShieldOff, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { ApiError } from '../lib/api.ts';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const spring = { type: 'spring' as const, stiffness: 420, damping: 36 };
export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } };
export const rise = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const } } };

export function Panel({ children, className, pad = true, title, aside, id }: { children: ReactNode; className?: string; pad?: boolean; title?: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <motion.section id={id} variants={rise} className={cx('panel', className)}>
      {title || aside ? (
        <header className="flex items-center justify-between gap-3 px-5 pt-4">
          <h2 className="text-[13px] font-semibold tracking-tight">{title}</h2>
          {aside}
        </header>
      ) : null}
      <div className={cx(pad && 'p-5', !!title && pad && 'pt-3')}>{children}</div>
    </motion.section>
  );
}

const TONES = {
  ok: 'text-ok bg-ok/10', warn: 'text-warn bg-warn/10', bad: 'text-bad bg-bad/10', info: 'text-info bg-info/10', brand: 'text-saffron-600 bg-saffron-400/15 dark:text-saffron-300', mute: 'text-ink-600 bg-ink-100 dark:text-ink-300 dark:bg-white/8',
} as const;
export type Tone = keyof typeof TONES;
export function Badge({ tone = 'mute', children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-4', TONES[tone])}>
      {dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
      {children}
    </span>
  );
}

export function Button({ variant = 'default', size = 'md', busy, icon, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'ghost' | 'danger'; size?: 'sm' | 'md'; busy?: boolean; icon?: ReactNode }) {
  const v = {
    default: 'bg-[var(--panel)] border border-[var(--line-strong)] hover:bg-ink-50 dark:hover:bg-white/5',
    primary: 'bg-saffron-500 text-white hover:bg-saffron-600 border border-transparent shadow-sm',
    ghost: 'border border-transparent hover:bg-ink-100 dark:hover:bg-white/6 text-[var(--muted)] hover:text-[var(--text)]',
    danger: 'bg-bad text-white hover:brightness-110 border border-transparent',
  }[variant];
  return (
    <button {...p} disabled={p.disabled || busy} className={cx('inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50', size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]', v, className)}>
      {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cx('skeleton rounded-md', className)} />;
export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="rounded border border-[var(--line-strong)] bg-[var(--panel)] px-1.5 py-px font-mono text-[10px] text-[var(--muted)]">{children}</kbd>;

export function StatusDot({ tone, pulse }: { tone: 'ok' | 'warn' | 'bad' | 'mute'; pulse?: boolean }) {
  const c = { ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad', mute: 'bg-ink-400' }[tone];
  return (
    <span className="relative inline-flex size-2">
      {pulse ? <span className={cx('absolute inset-0 animate-ping-soft rounded-full', c)} aria-hidden /> : null}
      <span className={cx('relative size-2 rounded-full', c)} />
    </span>
  );
}

export function EmptyState({ title, body, icon, action }: { title: string; body?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="grid size-10 place-items-center rounded-xl bg-ink-100 text-ink-500 dark:bg-white/6">{icon ?? <Inbox className="size-5" />}</div>
      <p className="text-[13px] font-semibold">{title}</p>
      {body ? <p className="max-w-md text-[13px] text-[var(--muted)]">{body}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  const Icon = e?.kind === 'forbidden' ? ShieldOff : e?.kind === 'missing' ? DatabaseZap : AlertTriangle;
  const t = e?.kind === 'forbidden' ? 'Not available for your role' : e?.kind === 'missing' ? 'Backend part not installed' : 'Could not load this';
  const b = e?.kind === 'missing' ? 'Apply supabase/proposed/20261221000000_admin_command_centre.sql in the Supabase SQL editor, then reload.' : (e?.message ?? (error instanceof Error ? error.message : 'Something went wrong.'));
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center" role="alert">
      <div className="grid size-10 place-items-center rounded-xl bg-warn/10 text-warn"><Icon className="size-5" /></div>
      <p className="text-[13px] font-semibold">{t}</p>
      <p className="max-w-md text-[13px] text-[var(--muted)]">{b}</p>
      {onRetry && e?.kind !== 'forbidden' ? <Button onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}

/** A metric that cannot be measured yet: said plainly, never drawn as zero. */
export function Unavailable({ what, why }: { what: string; why: string }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-dashed border-[var(--line-strong)] p-4 text-[13px]">
      <DatabaseZap className="mt-0.5 size-4 shrink-0 text-[var(--muted)]" aria-hidden />
      <div><p className="font-medium">{what}: not measurable yet</p><p className="mt-0.5 text-[var(--muted)]">{why}</p></div>
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs, label }: { value: T; onChange: (v: T) => void; tabs: readonly { value: T; label: string; count?: number }[]; label: string }) {
  const id = useId();
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 border-b border-[var(--line)]">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)} className={cx('relative -mb-px px-3 py-2 text-[13px] font-medium transition', value === t.value ? 'text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]')}>
          {t.label}{t.count !== undefined ? <span className="tnum ml-1.5 text-[11px] text-[var(--muted)]">{t.count}</span> : null}
          {value === t.value ? <motion.span layoutId={`tab-${id}`} transition={spring} className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-saffron-500" /> : null}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: readonly { value: T; label: string }[]; label: string }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-ink-100 p-0.5 dark:bg-white/6">
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className="relative rounded-md px-2.5 py-1 text-xs font-medium">
          {value === o.value ? <motion.span layoutId={`seg-${id}`} transition={spring} className="absolute inset-0 rounded-md bg-[var(--panel)] shadow-sm" /> : null}
          <span className={cx('relative', value === o.value ? 'text-[var(--text)]' : 'text-[var(--muted)]')}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={cx('relative block', className)}>
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-8 w-full rounded-lg border border-[var(--line-strong)] bg-[var(--panel)] pl-8 pr-2.5 text-[13px] outline-none transition placeholder:text-ink-400 focus:border-saffron-400" />
    </label>
  );
}

export function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: readonly { value: string; label: string }[]; label: string }) {
  return (
    <label className="inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-8 rounded-lg border border-[var(--line-strong)] bg-[var(--panel)] px-2.5 text-[13px] outline-none focus:border-saffron-400">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function TextField({ label, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-[13px] font-medium">{label}
      <input {...p} className="mt-1 h-9 w-full rounded-lg border border-[var(--line-strong)] bg-transparent px-3 font-normal outline-none focus:border-saffron-400" />
    </label>
  );
}

export function Progress({ value, tone = 'brand' }: { value: number | null; tone?: 'brand' | 'ok' | 'warn' | 'bad' }) {
  const c = { brand: 'bg-saffron-400', ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-white/8" role="progressbar" aria-valuenow={value ?? undefined} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className={cx('h-full rounded-full', c)} initial={{ width: 0 }} animate={{ width: `${Math.min(100, value ?? 0)}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} />
    </div>
  );
}

/* ---------- toasts ---------- */
interface Toast { id: number; tone: 'ok' | 'bad'; text: string }
const ToastCtx = createContext<(tone: Toast['tone'], text: string) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((tone: Toast['tone'], text: string) => {
    const id = (seq.current += 1);
    setItems((x) => [...x, { id, tone, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 24 }} transition={spring} className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-[var(--line-strong)] bg-[var(--panel)] p-3 text-[13px] shadow-[var(--shadow-pop)]">
              <span className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white', t.tone === 'ok' ? 'bg-ok' : 'bg-bad')}>{t.tone === 'ok' ? <Check className="size-3" /> : <X className="size-3" />}</span>
              <span>{t.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- overlays ---------- */
/** Open layers, innermost last: Escape closes only the topmost one (a confirm over a drawer must not close the drawer too). */
const escapeStack: symbol[] = [];
function useEscape(onClose: () => void, on: boolean) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!on) return;
    const id = Symbol('layer');
    escapeStack.push(id);
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && escapeStack[escapeStack.length - 1] === id) close.current(); };
    window.addEventListener('keydown', h);
    return () => {
      window.removeEventListener('keydown', h);
      const i = escapeStack.indexOf(id);
      if (i >= 0) escapeStack.splice(i, 1);
    };
  }, [on]);
}

/** Drawers and dialogs are drawn on document.body: the page area is its own stacking layer under the top bar, which would otherwise cover their headers. */
const onBody = (node: ReactNode) => createPortal(node, document.body);

export function Drawer({ open, onClose, title, subtitle, children, width = 480 }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; width?: number }) {
  useEscape(onClose, open);
  return onBody(
    <AnimatePresence>
      {open ? (
        <>
          <motion.div className="fixed inset-0 z-40 bg-ink-950/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : 'Details'} style={{ width }} className="fixed inset-y-0 right-0 z-50 flex max-w-full flex-col border-l border-[var(--line-strong)] bg-[var(--panel)] shadow-[var(--shadow-pop)]" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={spring}>
            <header className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
              <div className="min-w-0"><h2 className="truncate text-[15px] font-semibold">{title}</h2>{subtitle ? <p className="mt-0.5 text-xs text-[var(--muted)]">{subtitle}</p> : null}</div>
              <button aria-label="Close" onClick={onClose} className="rounded-md p-1 text-[var(--muted)] hover:bg-ink-100 dark:hover:bg-white/6"><X className="size-4" /></button>
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

/** A confirmation that can require a written reason (sent to the server and kept in the audit trail). */
export function ConfirmDialog({ open, onClose, title, body, confirmLabel, danger, needReason = true, onConfirm }: {
  open: boolean; onClose: () => void; title: string; body?: ReactNode; confirmLabel: string; danger?: boolean; needReason?: boolean; onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEscape(onClose, open);
  useEffect(() => { if (open) { setReason(''); setError(null); } }, [open]);
  const ok = !needReason || reason.trim().length >= 3;
  async function submit() {
    setBusy(true);
    setError(null);
    try { await onConfirm(reason.trim()); onClose(); } catch (e) { setError(e instanceof Error ? e.message : 'Failed'); } finally { setBusy(false); }
  }
  return onBody(
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-[55] grid place-items-center bg-ink-950/50 p-4 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.form onSubmit={(e) => { e.preventDefault(); if (ok) void submit(); }} onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true" aria-label={title} initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.97, opacity: 0 }} transition={spring} className="w-full max-w-md rounded-2xl border border-[var(--line-strong)] bg-[var(--panel)] p-5 shadow-[var(--shadow-pop)]">
            <h2 className="text-[15px] font-semibold">{title}</h2>
            {body ? <div className="mt-1.5 text-[13px] text-[var(--muted)]">{body}</div> : null}
            {needReason ? <div className="mt-4"><TextField label="Reason (saved in the audit trail)" autoFocus value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /></div> : null}
            {error ? <p role="alert" className="mt-3 text-[13px] text-bad">{error}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
              <Button type="submit" variant={danger ? 'danger' : 'primary'} busy={busy} disabled={!ok}>{confirmLabel}</Button>
            </div>
          </motion.form>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
export const useStable = <T,>(v: T): T => useMemo(() => v, [JSON.stringify(v)]); // eslint-disable-line react-hooks/exhaustive-deps
