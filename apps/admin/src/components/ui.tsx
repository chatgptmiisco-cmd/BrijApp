import { animate, motion, useInView, useMotionValue, useTransform } from 'motion/react';
import { AlertTriangle, DatabaseZap, Inbox, Loader2, ShieldOff } from 'lucide-react';
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ApiError } from '../lib/api.ts';
import { compact, num } from '../lib/format.ts';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
export const rise = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 260, damping: 26 } } };

export function Card({ children, className, pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <motion.section variants={rise} className={cx('rounded-2xl border border-ink-200/70 bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)] dark:border-white/10 dark:bg-ink-900', pad && 'p-5', className)}>
      {children}
    </motion.section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-maroon-800 dark:text-gold-300">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-ink-500 dark:text-ink-400">{subtitle}</p> : null}
      </div>
      {actions}
    </div>
  );
}

const TONES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/20',
  maroon: 'bg-maroon-50 text-maroon-700 ring-maroon-600/20 dark:bg-maroon-400/10 dark:text-maroon-200 dark:ring-maroon-400/20',
  gray: 'bg-ink-100 text-ink-700 ring-ink-400/20 dark:bg-white/5 dark:text-ink-200 dark:ring-white/10',
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = 'gray', children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', TONES[tone])}>
      {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

export function Button({ variant = 'primary', busy, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger'; busy?: boolean }) {
  const v = {
    primary: 'bg-maroon-700 text-white hover:bg-maroon-600 shadow-sm dark:bg-gold-400 dark:text-maroon-900 dark:hover:bg-gold-300',
    ghost: 'text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-white/5',
    danger: 'bg-red-600 text-white hover:bg-red-500',
  }[variant];
  return (
    <button {...p} disabled={p.disabled || busy} className={cx('inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50', v, className)}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('skeleton rounded-lg', className)} />;
}

export function EmptyState({ title, body, icon }: { title: string; body?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-ink-100 text-ink-500 dark:bg-white/5">{icon ?? <Inbox className="size-6" />}</div>
      <p className="font-semibold">{title}</p>
      {body ? <p className="max-w-md text-sm text-ink-500 dark:text-ink-400">{body}</p> : null}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  const Icon = e?.kind === 'forbidden' ? ShieldOff : e?.kind === 'missing' ? DatabaseZap : AlertTriangle;
  const title = e?.kind === 'forbidden' ? 'No admin access' : e?.kind === 'missing' ? 'Admin backend not installed' : 'Could not load this';
  const body =
    e?.kind === 'missing'
      ? 'Apply supabase/proposed/20261220000000_admin_console.sql to the project, then reload.'
      : e?.kind === 'forbidden'
        ? 'Ask an owner to add this account to admin_users.'
        : (e?.message ?? 'Something went wrong.');
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center" role="alert">
      <div className="grid size-12 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-400/10"><Icon className="size-6" /></div>
      <p className="font-semibold">{title}</p>
      <p className="max-w-md text-sm text-ink-500 dark:text-ink-400">{body}</p>
      {onRetry && e?.kind !== 'forbidden' ? <Button variant="ghost" onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}

/** Section whose source table is not installed yet. */
export function NotSetUp({ what }: { what: string }) {
  return <EmptyState icon={<DatabaseZap className="size-6" />} title={`${what} is not set up yet`} body="The table behind this section has not been created in the database, so there is nothing to count." />;
}

function CountUp({ value, short }: { value: number; short?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => (short ? compact(Math.round(v)) : num(Math.round(v))));
  useEffect(() => {
    if (!seen) return;
    const c = animate(mv, value, { duration: 0.9, ease: 'easeOut' });
    return () => c.stop();
  }, [seen, value, mv]);
  return <motion.span ref={ref}>{text}</motion.span>;
}

export function Stat({ label, value, hint, icon, tone = 'maroon', short, delta, live }: {
  label: string; value: number | null; hint?: string; icon: ReactNode; tone?: 'maroon' | 'gold' | 'green' | 'blue'; short?: boolean; delta?: number | null; live?: boolean;
}) {
  const bg = { maroon: 'bg-maroon-50 text-maroon-700 dark:bg-maroon-400/10 dark:text-maroon-200', gold: 'bg-gold-300/60 text-amber-800 dark:bg-gold-400/10 dark:text-gold-300', green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300', blue: 'bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300' }[tone];
  return (
    <Card className="group relative overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-ink-500 dark:text-ink-400">{label}</p>
        <div className={cx('relative grid size-9 place-items-center rounded-xl', bg)}>
          {live ? <span className="absolute inset-0 animate-pulse-ring rounded-xl bg-emerald-400/40" aria-hidden /> : null}
          <span className="relative">{icon}</span>
        </div>
      </div>
      <p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight">{value === null ? '-' : <CountUp value={value} short={short} />}</p>
      <div className="mt-1 flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
        {delta !== undefined && delta !== null ? <span className={cx('font-semibold', delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>{delta >= 0 ? '+' : ''}{delta}% vs last week</span> : null}
        {hint ? <span>{hint}</span> : null}
      </div>
    </Card>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: readonly { value: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-ink-100 p-1 dark:bg-white/5">
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className="relative rounded-lg px-3 py-1.5 text-sm font-medium transition">
          {value === o.value ? <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-ink-800" transition={{ type: 'spring', stiffness: 400, damping: 32 }} /> : null}
          <span className={cx('relative', value === o.value ? 'text-maroon-700 dark:text-gold-300' : 'text-ink-500')}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function TableShell({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-ink-200/70 text-xs uppercase tracking-wide text-ink-500 dark:border-white/10 dark:text-ink-400">
            {head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100 dark:divide-white/5">{children}</tbody>
      </table>
    </div>
  );
}

export function Row({ children, i = 0 }: { children: ReactNode; i?: number }) {
  return (
    <motion.tr initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.02 }} className="transition hover:bg-ink-50 dark:hover:bg-white/[0.03]">
      {children}
    </motion.tr>
  );
}
export const Td = ({ children, className }: { children: ReactNode; className?: string }) => <td className={cx('px-4 py-3', className)}>{children}</td>;
