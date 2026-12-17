import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { themeById, type ThemeId } from '../lib/themes.ts';

const KEY = 'mb-admin-theme-v2';
interface Ctx { theme: ThemeId; setTheme: (t: ThemeId) => void; dark: boolean }
const C = createContext<Ctx | null>(null);

function initial(): ThemeId {
  const asked = new URLSearchParams(location.search).get('theme');
  if (asked) return themeById(asked).id;
  const saved = localStorage.getItem(KEY);
  if (saved) return themeById(saved).id;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'shyam' : 'heritage';
}
function apply(id: ThemeId, animate: boolean) {
  const root = document.documentElement;
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-fade');
    window.setTimeout(() => root.classList.remove('theme-fade'), 600);
  }
  root.dataset.theme = id;
  root.classList.toggle('dark', themeById(id).dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeById(id).swatch[0]);
}
apply(initial(), false); // before first paint, so there is no flash

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, set] = useState<ThemeId>(initial);
  const setTheme = useCallback((t: ThemeId) => { apply(t, true); localStorage.setItem(KEY, t); set(t); }, []);
  useEffect(() => {
    const h = (e: StorageEvent) => { if (e.key === KEY && e.newValue) { apply(themeById(e.newValue).id, true); set(themeById(e.newValue).id); } };
    window.addEventListener('storage', h);
    return () => window.removeEventListener('storage', h);
  }, []);
  const value = useMemo(() => ({ theme, setTheme, dark: themeById(theme).dark }), [theme, setTheme]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useTheme(): Ctx {
  const v = useContext(C);
  if (!v) throw new Error('useTheme outside ThemeProvider');
  return v;
}
