import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Kbd, cx, spring, useDebounced } from '../ds/ui.tsx';
import { api } from '../lib/api.ts';
import { ALL_ITEMS } from '../lib/nav.ts';

interface Entry { key: string; label: string; sub: string; to: string; icon: React.ReactNode }

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const nav = useNavigate();
  const ref = useRef<HTMLInputElement>(null);
  const dq = useDebounced(q.trim(), 250);
  useEffect(() => { if (open) { setQ(''); setIdx(0); setTimeout(() => ref.current?.focus(), 30); } }, [open]);
  const hits = useQuery({ queryKey: ['search', dq], queryFn: () => api.search(dq), enabled: open && dq.length >= 2, retry: 0, staleTime: 60_000 });
  const entries = useMemo<Entry[]>(() => {
    const t = q.trim().toLowerCase();
    const pages = ALL_ITEMS.filter((i) => !t || `${i.label} ${i.group} ${i.keywords ?? ''}`.toLowerCase().includes(t)).slice(0, 8)
      .map((i) => ({ key: `p${i.to}`, label: i.label, sub: `Go to · ${i.group}`, to: i.to, icon: <i.icon className="size-4" /> }));
    const found = (hits.data ?? []).map((h) => ({ key: `h${h.kind}${h.id}`, label: h.title, sub: `${h.kind} · ${h.sub}`, to: h.href, icon: <Search className="size-4" /> }));
    return [...pages, ...found];
  }, [q, hits.data]);
  useEffect(() => { setIdx(0); }, [entries.length]);
  const go = (e: Entry | undefined) => { if (e) { nav(e.to); onClose(); } };
  return (
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-[60] flex items-start justify-center bg-ink-950/50 p-4 pt-[12vh] backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label="Command palette" onClick={(e) => e.stopPropagation()} initial={{ scale: 0.96, y: -8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.98, opacity: 0 }} transition={spring} className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--panel)] shadow-[var(--shadow-pop)]">
            <div className="flex items-center gap-2 border-b border-[var(--line)] px-4">
              <Search className="size-4 text-[var(--muted)]" />
              <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" placeholder="Jump to a page, or search places, stories, bhakti, seva…" className="h-12 flex-1 bg-transparent text-sm outline-none"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') onClose();
                  if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, entries.length - 1)); }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
                  if (e.key === 'Enter') go(entries[idx]);
                }} />
              <Kbd>Esc</Kbd>
            </div>
            <ul role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
              {entries.map((e, i) => (
                <li key={e.key} role="option" aria-selected={i === idx}>
                  <button onMouseEnter={() => setIdx(i)} onClick={() => go(e)} className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px]', i === idx ? 'bg-saffron-400/15' : '')}>
                    <span className="text-[var(--muted)]">{e.icon}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{e.label}</span><span className="block truncate text-[11px] text-[var(--muted)]">{e.sub}</span></span>
                    {i === idx ? <CornerDownLeft className="size-3.5 text-[var(--muted)]" /> : null}
                  </button>
                </li>
              ))}
              {entries.length === 0 ? <li className="px-3 py-6 text-center text-[13px] text-[var(--muted)]">{hits.isFetching ? 'Searching…' : 'Nothing matches.'}</li> : null}
            </ul>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
