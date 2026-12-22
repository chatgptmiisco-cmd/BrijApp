import { animate, motion, useInView, useMotionValue, useTransform } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { compact, num } from '../lib/format.ts';
import { cx, rise, Skeleton } from './ui.tsx';

export function CountUp({ value, short, format }: { value: number; short?: boolean; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => (format ? format(v) : short ? compact(Math.round(v)) : num(Math.round(v))));
  useEffect(() => {
    if (!seen) return;
    const c = animate(mv, value, { duration: 0.8, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [seen, value, mv]);
  return <motion.span ref={ref}>{text}</motion.span>;
}

export function Sparkline({ values, tone = 'saffron' }: { values: (number | null)[]; tone?: 'saffron' | 'ok' | 'info' }) {
  const pts = values.map((v) => v ?? 0);
  if (pts.length < 2 || pts.every((v) => v === 0)) return <div className="h-8" aria-hidden />;
  const max = Math.max(...pts);
  const w = 120;
  const h = 32;
  const step = w / (pts.length - 1);
  const line = pts.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)} ${(h - 3 - (v / (max || 1)) * (h - 6)).toFixed(1)}`).join(' ');
  const color = { saffron: 'var(--color-saffron-400)', ok: 'var(--color-ok)', info: 'var(--color-info)' }[tone];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full" preserveAspectRatio="none" aria-hidden>
      <motion.path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: 'easeOut' }} />
      <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={color} opacity="0.08" />
    </svg>
  );
}

export function Delta({ value }: { value: number | null }) {
  if (value === null) return <span className="text-[11px] text-[var(--muted)]">no comparison</span>;
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  return (
    <span className={cx('inline-flex items-center gap-0.5 text-[11px] font-medium', value > 0 ? 'text-ok' : value < 0 ? 'text-bad' : 'text-[var(--muted)]')}>
      <Icon className="size-3" aria-hidden />{Math.abs(value)}%
    </span>
  );
}

/** One metric. value === null means "cannot be measured" and says so (it is never drawn as zero). */
export function Kpi({ label, value, delta, hint, spark, short, format, icon, unavailable, loading, onClick }: {
  label: string; value: number | null; delta?: number | null; hint?: ReactNode; spark?: (number | null)[]; short?: boolean; format?: (n: number) => string; icon?: ReactNode; unavailable?: string; loading?: boolean; onClick?: () => void;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between text-[var(--muted)]">
        <span className="text-xs font-medium">{label}</span>
        {icon}
      </div>
      {loading ? <Skeleton className="mt-3 h-7 w-20" /> : (
        <p className="tnum mt-2 text-[26px] font-semibold leading-none tracking-tight">{value === null && format ? <span className="text-[var(--muted)]" title={unavailable}>n/a</span> : <CountUp value={value ?? 0} short={short} format={format} />}</p>
      )}
      <div className="mt-2 flex min-h-4 items-center gap-2">
        {value !== null && delta !== undefined ? <Delta value={delta} /> : null}
        <span className="truncate text-[11px] text-[var(--muted)]">{value === null ? unavailable : hint}</span>
      </div>
      {spark ? <div className="mt-2"><Sparkline values={spark} /></div> : null}
    </>
  );
  const cls = 'panel block w-full p-4 text-left';
  return onClick ? (
    <motion.button variants={rise} onClick={onClick} className={cx(cls, 'transition hover:border-saffron-300 hover:shadow-md')}>{body}</motion.button>
  ) : (
    <motion.div variants={rise} className={cls}>{body}</motion.div>
  );
}
