import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { presetRange, type Range } from '../lib/range.ts';

interface Ctx { range: Range; setRange: (r: Range) => void }
const C = createContext<Ctx | null>(null);
const KEY = 'mb-admin-range';
export function RangeProvider({ children }: { children: ReactNode }) {
  const [range, setRange] = useState<Range>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Range | null;
      if (v && v.preset !== 'custom') return presetRange(v.preset);
      if (v && /^\d{4}-\d{2}-\d{2}$/.test(v.from) && /^\d{4}-\d{2}-\d{2}$/.test(v.to)) return v;
    } catch { /* fall through */ }
    return presetRange('30d');
  });
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(range)); }, [range]);
  const value = useMemo(() => ({ range, setRange }), [range]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useRange(): Ctx {
  const v = useContext(C);
  if (!v) throw new Error('useRange outside RangeProvider');
  return v;
}
