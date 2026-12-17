import { AnimatePresence, motion } from 'motion/react';
import { Columns3, Download, Rows3 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toCsv } from '../lib/csv.ts';
import { num } from '../lib/format.ts';
import { Button, cx, EmptyState, ErrorState, Skeleton, spring } from './ui.tsx';

export interface Column<T> { key: string; header: string; cell: (row: T) => ReactNode; csv?: (row: T) => unknown; className?: string; hidden?: boolean; align?: 'right' }

/**
 * Server-paged table: rows arrive page by page (load more), columns can be hidden (kept per table), density can be switched,
 * rows can be selected for bulk actions and opened in a detail panel. Nothing is filtered or sorted in the browser: the filters
 * above the table go to the server, so the numbers always describe the real data.
 */
export function DataTable<T>({ id, columns, rows, total, loading, error, onRetry, hasMore, loadingMore, onLoadMore, rowKey, onOpen, selectable, bulk, empty, exportName }: {
  id: string; columns: Column<T>[]; rows: T[]; total: number; loading: boolean; error?: unknown; onRetry?: () => void; hasMore: boolean; loadingMore: boolean; onLoadMore: () => void;
  rowKey: (r: T) => string; onOpen?: (r: T) => void; selectable?: boolean; bulk?: (selected: T[], clear: () => void) => ReactNode; empty?: ReactNode; exportName?: string;
}) {
  const [hidden, setHidden] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(`mb-cols:${id}`) ?? '[]') as string[]; } catch { return []; } });
  const [dense, setDense] = useState(() => localStorage.getItem('mb-density') === 'compact');
  const [menu, setMenu] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => { localStorage.setItem(`mb-cols:${id}`, JSON.stringify(hidden)); }, [hidden, id]);
  useEffect(() => { localStorage.setItem('mb-density', dense ? 'compact' : 'comfortable'); }, [dense]);
  useEffect(() => {
    if (!menu) return;
    const h = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [menu]);
  const visible = useMemo(() => columns.filter((c) => !hidden.includes(c.key) && !c.hidden), [columns, hidden]);
  const selected = rows.filter((r) => sel.has(rowKey(r)));
  const allOn = rows.length > 0 && selected.length === rows.length;
  const clear = () => setSel(new Set());

  function download() {
    const out = rows.map((r) => Object.fromEntries(visible.map((c) => [c.header, c.csv ? c.csv(r) : ''])));
    const blob = new Blob([toCsv(out)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${exportName ?? id}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-2">
        <p className="tnum text-xs text-[var(--muted)]" aria-live="polite">{loading ? 'Loading…' : `${num(rows.length)} of ${num(total)}`}</p>
        <div className="relative flex items-center gap-1" ref={menuRef}>
          {exportName ? <Button size="sm" variant="ghost" icon={<Download className="size-3.5" />} onClick={download} disabled={rows.length === 0}>Export page</Button> : null}
          <Button size="sm" variant="ghost" aria-label={dense ? 'Comfortable rows' : 'Compact rows'} icon={<Rows3 className="size-3.5" />} onClick={() => setDense((d) => !d)}>{dense ? 'Compact' : 'Comfortable'}</Button>
          <Button size="sm" variant="ghost" icon={<Columns3 className="size-3.5" />} onClick={() => setMenu((m) => !m)} aria-expanded={menu}>Columns</Button>
          <AnimatePresence>
            {menu ? (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 top-9 z-20 w-48 rounded-xl border border-[var(--line-strong)] bg-[var(--panel)] p-2 shadow-[var(--shadow-pop)]">
                {columns.filter((c) => !c.hidden).map((c) => (
                  <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-ink-50 dark:hover:bg-white/5">
                    <input type="checkbox" checked={!hidden.includes(c.key)} onChange={(e) => setHidden((h) => (e.target.checked ? h.filter((k) => k !== c.key) : [...h, c.key]))} className="accent-saffron-500" />{c.header}
                  </label>
                ))}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {selectable && selected.length > 0 && bulk ? (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden border-b border-saffron-200 bg-saffron-50 dark:border-saffron-700/40 dark:bg-saffron-500/10">
            <div className="flex items-center gap-3 px-4 py-2 text-[13px]"><span className="font-medium">{selected.length} selected</span>{bulk(selected, clear)}<button onClick={clear} className="ml-auto text-xs text-[var(--muted)] underline-offset-2 hover:underline">Clear</button></div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {error ? <ErrorState error={error} onRetry={onRetry} /> : loading ? (
        <div className="space-y-2 p-4">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-8" />)}</div>
      ) : rows.length === 0 ? (empty ?? <EmptyState title="Nothing matches" body="Try removing a filter." />) : (
        <>
          <div className="overflow-x-auto">
            <table className={cx('w-full min-w-[640px] text-left text-[13px]', dense && 'density-compact')}>
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] uppercase tracking-wide text-[var(--muted)]">
                  {selectable ? <th className="w-10 px-4 py-2"><input type="checkbox" aria-label="Select all on this page" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(rows.map(rowKey)))} className="accent-saffron-500" /></th> : null}
                  {visible.map((c) => <th key={c.key} scope="col" className={cx('px-4 py-2 font-medium', c.align === 'right' && 'text-right')}>{c.header}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {rows.map((r, i) => {
                  const k = rowKey(r);
                  return (
                    <motion.tr key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 10) * 0.015 }} onClick={onOpen ? () => onOpen(r) : undefined} className={cx('transition-colors hover:bg-ink-50 dark:hover:bg-white/[0.03]', onOpen && 'cursor-pointer', sel.has(k) && 'bg-saffron-50/60 dark:bg-saffron-500/5')}>
                      {selectable ? <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label="Select row" checked={sel.has(k)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })} className="accent-saffron-500" /></td> : null}
                      {visible.map((c) => <td key={c.key} className={cx('px-4 py-2.5 align-middle', c.align === 'right' && 'text-right tnum', c.className)}>{c.cell(r)}</td>)}
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {hasMore ? <div className="flex justify-center border-t border-[var(--line)] p-3"><Button busy={loadingMore} onClick={onLoadMore}>Load more</Button></div> : null}
        </>
      )}
    </div>
  );
}
