import { useCallback, useEffect, useState } from 'react';

type Mode = 'light' | 'dark';
const KEY = 'mb-admin-theme';
const initial = (): Mode => {
  const saved = localStorage.getItem(KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};
export function useTheme() {
  const [mode, setMode] = useState<Mode>(initial);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark');
    localStorage.setItem(KEY, mode);
  }, [mode]);
  const toggle = useCallback(() => setMode((m) => (m === 'dark' ? 'light' : 'dark')), []);
  return { mode, toggle, setMode };
}
