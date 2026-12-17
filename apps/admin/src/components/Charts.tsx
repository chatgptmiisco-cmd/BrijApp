import { useId } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { shortDay } from '../lib/format.ts';

const PALETTE = ['#6b1d28', '#e8a63a', '#2c6253', '#4f7cac', '#a63a49', '#9b9188', '#c9606c'];

const tip = {
  contentStyle: { borderRadius: 12, border: '1px solid rgb(0 0 0 / 0.08)', boxShadow: '0 8px 24px rgb(0 0 0 / 0.12)', fontSize: 12 },
  labelStyle: { fontWeight: 600 },
} as const;

export function Trend({ data, keys, height = 220 }: { data: ({ day: string } & Record<string, number | string>)[]; keys: { key: string; label: string; color?: string }[]; height?: number }) {
  const id = useId();
  return (
    <div style={{ height }} role="img" aria-label={`Chart of ${keys.map((k) => k.label).join(' and ')} over the last 30 days`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            {keys.map((k, i) => (
              <linearGradient key={k.key} id={`${id}-${k.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={k.color ?? PALETTE[i]} stopOpacity={0.35} />
                <stop offset="100%" stopColor={k.color ?? PALETTE[i]} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.08} vertical={false} />
          <XAxis dataKey="day" tickFormatter={shortDay} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip {...tip} labelFormatter={(d) => shortDay(String(d))} />
          {keys.map((k, i) => (
            <Area key={k.key} type="monotone" dataKey={k.key} name={k.label} stroke={k.color ?? PALETTE[i]} strokeWidth={2.2} fill={`url(#${id}-${k.key})`} isAnimationActive animationDuration={900} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data, height = 190 }: { data: { name: string; value: number }[]; height?: number }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="flex items-center gap-4">
      <div style={{ height, width: height }} role="img" aria-label={data.map((d) => `${d.name} ${d.value}`).join(', ')}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={3} cornerRadius={6} stroke="none" animationDuration={900}>
              {data.map((d, i) => <Cell key={d.name} fill={PALETTE[i % PALETTE.length]} />)}
            </Pie>
            <Tooltip {...tip} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} /><span className="truncate">{d.name}</span></span>
            <span className="tabular-nums text-ink-500">{d.value}{total > 0 ? ` · ${Math.round((d.value / total) * 100)}%` : ''}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Bars({ data, height = 200 }: { data: { name: string; value: number }[]; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={data.map((d) => `${d.name} ${d.value}`).join(', ')}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={96} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
          <Tooltip {...tip} cursor={{ fill: 'rgb(0 0 0 / 0.04)' }} />
          <Bar dataKey="value" radius={[0, 8, 8, 0]} animationDuration={900}>
            {data.map((d, i) => <Cell key={d.name} fill={PALETTE[i % PALETTE.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
