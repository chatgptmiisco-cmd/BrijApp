import { motion } from 'motion/react';
import { useReducedMotion } from 'motion/react';
import { useId, useMemo } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { shortDay } from '../lib/format.ts';
import { cx } from './ui.tsx';

import { useTheme } from '../hooks/useTheme.tsx';

/** Chart colours come from the active theme. They are resolved to real colour values because SVG attributes do not reliably accept var(). */
export function useColors(): string[] {
  const { theme } = useTheme();
  return useMemo(() => {
    const cs = getComputedStyle(document.documentElement);
    return [1, 2, 3, 4, 5, 6, 7].map((i) => cs.getPropertyValue(`--c${i}`).trim() || '#999');
  }, [theme]); // eslint-disable-line react-hooks/exhaustive-deps
}
export const useTone = (tone: 'bad' | 'ok' | 'warn' | 'info'): string => {
  const { theme } = useTheme();
  return useMemo(() => getComputedStyle(document.documentElement).getPropertyValue(`--color-${tone}`).trim(), [theme, tone]); // eslint-disable-line react-hooks/exhaustive-deps
};
const tip = { contentStyle: { borderRadius: 10, border: '1px solid var(--line-strong)', background: 'var(--panel)', color: 'var(--text)', boxShadow: 'var(--shadow-pop)', fontSize: 12, padding: '8px 10px' }, labelStyle: { fontWeight: 600, marginBottom: 2 }, itemStyle: { padding: 0 } } as const;
const axis = { tick: { fontSize: 11, fill: 'var(--muted)' }, tickLine: false, axisLine: false } as const;

export function AreaTrend({ data, keys, height = 220 }: { data: Record<string, number | string | null>[]; keys: { key: string; label: string; color?: string }[]; height?: number }) {
  const COLORS = useColors();
  const reduce = useReducedMotion();
  const id = useId();
  return (
    <div style={{ height }} role="img" aria-label={`Trend of ${keys.map((k) => k.label).join(' and ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
          <defs>{keys.map((k, i) => <linearGradient key={k.key} id={`${id}${k.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={k.color ?? COLORS[i]} stopOpacity={0.28} /><stop offset="100%" stopColor={k.color ?? COLORS[i]} stopOpacity={0} /></linearGradient>)}</defs>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="day" tickFormatter={shortDay} {...axis} minTickGap={28} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...tip} labelFormatter={(d) => shortDay(String(d))} />
          {keys.map((k, i) => <Area key={k.key} type="monotone" dataKey={k.key} name={k.label} stroke={k.color ?? COLORS[i]} strokeWidth={2} fill={`url(#${id}${k.key})`} connectNulls={false} dot={false} activeDot={{ r: 3.5 }} animationDuration={reduce ? 0 : 800} />)}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data, size = 150 }: { data: { name: string; value: number }[]; size?: number }) {
  const COLORS = useColors();
  const reduce = useReducedMotion();
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ height: size, width: size }} role="img" aria-label={data.map((d) => `${d.name} ${d.value}`).join(', ')}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="96%" paddingAngle={2} cornerRadius={4} stroke="none" animationDuration={reduce ? 0 : 800}>
              {data.map((d, i) => <Cell key={d.name} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip {...tip} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><p className="tnum text-lg font-semibold leading-none">{total}</p><p className="mt-0.5 text-[10px] text-[var(--muted)]">total</p></div></div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-[13px]">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2"><span className="size-2 shrink-0 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} /><span className="truncate">{d.name}</span></span>
            <span className="tnum text-[var(--muted)]">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Bars({ data, height = 200, unit }: { data: { name: string; value: number }[]; height?: number; unit?: string }) {
  const COLORS = useColors();
  const reduce = useReducedMotion();
  return (
    <div style={{ height }} role="img" aria-label={data.map((d) => `${d.name} ${d.value}`).join(', ')}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={110} {...axis} tick={{ fontSize: 12, fill: 'var(--text)' }} />
          <Tooltip {...tip} cursor={{ fill: 'var(--line)' }} formatter={(v) => `${v}${unit ?? ''}`} />
          <Bar dataKey="value" radius={[0, 5, 5, 0]} barSize={14} animationDuration={reduce ? 0 : 800} background={{ fill: 'var(--line)', radius: 5 }}>
            {data.map((d, i) => <Cell key={d.name} fill={COLORS[i % COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ColumnTrend({ data, dataKey, label, height = 160, color }: { data: Record<string, number | string | null>[]; dataKey: string; label: string; height?: number; color?: string }) {
  const COLORS = useColors();
  const reduce = useReducedMotion();
  const fill = color ?? COLORS[0];
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="day" tickFormatter={shortDay} {...axis} minTickGap={28} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...tip} labelFormatter={(d) => shortDay(String(d))} cursor={{ fill: 'var(--line)' }} />
          <Bar dataKey={dataKey} name={label} fill={fill} radius={[3, 3, 0, 0]} animationDuration={reduce ? 0 : 700} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FunnelChart({ steps }: { steps: { label: string; count: number }[] }) {
  const top = steps[0]?.count ?? 0;
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => {
        const w = top > 0 ? Math.max((s.count / top) * 100, s.count > 0 ? 2 : 0) : 0;
        const prev = steps[i - 1]?.count ?? 0;
        const drop = i > 0 && prev > 0 ? Math.round((1 - s.count / prev) * 100) : null;
        return (
          <li key={s.label}>
            <div className="mb-1 flex items-baseline justify-between text-[13px]">
              <span className="font-medium">{i + 1}. {s.label}</span>
              <span className="tnum text-[var(--muted)]">{s.count}{top > 0 ? ` · ${Math.round((s.count / top) * 100)}%` : ''}{drop !== null ? <span className={cx('ml-2', drop > 50 ? 'text-bad' : '')}>−{drop}% from previous</span> : null}</span>
            </div>
            <div className="h-6 rounded-md bg-ink-100 dark:bg-white/6"><motion.div className="h-6 rounded-md bg-gradient-to-r from-saffron-400 to-saffron-500" initial={{ width: 0 }} animate={{ width: `${w}%` }} transition={{ duration: 0.7, delay: i * 0.08, ease: 'easeOut' }} /></div>
          </li>
        );
      })}
    </ol>
  );
}

export function CohortGrid({ rows }: { rows: { week: string; size: number; retained: number[] }[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-separate border-spacing-1 text-[12px]">
        <thead><tr className="text-left text-[var(--muted)]"><th className="px-2 font-medium">Cohort (week of)</th><th className="px-2 font-medium">Installs</th>{Array.from({ length: 8 }, (_, i) => <th key={i} className="px-1 text-center font-medium">W{i}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.week}>
              <td className="px-2 py-1 tnum">{shortDay(r.week)}</td><td className="px-2 tnum text-[var(--muted)]">{r.size}</td>
              {Array.from({ length: 8 }, (_, i) => {
                const v = r.retained[i];
                const p = v === undefined || r.size === 0 ? null : v / r.size;
                return <td key={i} className="rounded-md text-center tnum" style={p === null ? {} : { background: `color-mix(in srgb, var(--color-saffron-500) ${Math.round((0.12 + p * 0.78) * 100)}%, transparent)`, color: p > 0.55 ? '#fff' : 'var(--text)' }} title={p === null ? '' : `${v} of ${r.size}`}>{p === null ? '' : `${Math.round(p * 100)}%`}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
