import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronsLeft, ChevronsRight, LogOut, Menu, Palette, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { Badge, Button, Kbd, cx, spring } from '../ds/ui.tsx';
import { useMe } from '../hooks/queries.ts';
import { useRange } from '../hooks/range.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { useTheme } from '../hooks/useTheme.tsx';
import { THEMES } from '../lib/themes.ts';
import { fixturesOn } from '../lib/api.ts';
import { NAV, crumbs, type NavItem } from '../lib/nav.ts';
import { presetRange, rangeLabel, type Range } from '../lib/range.ts';
import { CommandPalette } from './CommandPalette.tsx';
import { api } from '../lib/api.ts';
import { ago } from '../lib/format.ts';

const ROLE_LABEL: Record<string, string> = { owner: 'Super Admin', content_manager: 'Content Manager', support: 'Support', analyst: 'Analyst', viewer: 'Read-only' };
const NEEDS: Record<string, keyof NonNullable<ReturnType<typeof useMe>['data']>['can']> = { '/users': 'users', '/notifications': 'notify', '/team': 'team', '/audit': 'audit', '/flags': 'flags', '/health': 'health' };
const PRESETS: Exclude<Range['preset'], 'custom'>[] = ['7d', '14d', '30d', '90d'];

function RangePicker() {
  const { range, setRange } = useRange();
  const [custom, setCustom] = useState(false);
  return (
    <div className="flex items-center gap-1.5">
      <div role="group" aria-label="Date range" className="hidden items-center rounded-lg border border-[var(--line)] bg-[var(--panel)] p-0.5 sm:flex">
        {PRESETS.map((p) => (
          <button key={p} aria-pressed={range.preset === p} onClick={() => { setCustom(false); setRange(presetRange(p)); }} className={cx('rounded-md px-2.5 py-1 text-xs font-medium transition', range.preset === p ? 'bg-saffron-400/20 text-saffron-700 dark:text-saffron-300' : 'text-[var(--muted)] hover:text-[var(--text)]')}>{p.replace('d', 'D')}</button>
        ))}
        <button aria-pressed={range.preset === 'custom'} onClick={() => setCustom((v) => !v)} className={cx('rounded-md px-2.5 py-1 text-xs font-medium', range.preset === 'custom' ? 'bg-saffron-400/20 text-saffron-700 dark:text-saffron-300' : 'text-[var(--muted)] hover:text-[var(--text)]')}>Custom</button>
      </div>
      <span className="sr-only">{rangeLabel(range)}</span>
      {custom || range.preset === 'custom' ? (
        <div className="flex items-center gap-1 text-xs">
          <input aria-label="From date" type="date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value, preset: 'custom' })} className="field h-8 px-2" />
          <span className="text-[var(--muted)]">to</span>
          <input aria-label="To date" type="date" value={range.to} min={range.from} onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value, preset: 'custom' })} className="field h-8 px-2" />
        </div>
      ) : null}
    </div>
  );
}

function SideLink({ item, collapsed, onNav }: { item: NavItem; collapsed: boolean; onNav: () => void }) {
  return (
    <NavLink to={item.to} end={item.to === '/' || item.to === '/analytics'} onClick={onNav} title={collapsed ? item.label : undefined} className={({ isActive }) => cx('group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors', isActive ? 'bg-saffron-400/15 text-saffron-700 dark:text-saffron-300' : 'text-[var(--muted)] hover:bg-black/[.04] hover:text-[var(--text)] dark:hover:bg-white/[.06]')}>
      {({ isActive }) => (
        <>
          {isActive ? <motion.span layoutId="nav-active" transition={spring} className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-saffron-500" /> : null}
          <item.icon className="size-4 shrink-0" aria-hidden />
          {collapsed ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
        </>
      )}
    </NavLink>
  );
}

export function Shell() {
  const { signOut, session } = useAuth();
  const { theme, setTheme } = useTheme();
  const [themeMenu, setThemeMenu] = useState(false);
  const me = useMe();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('mb-nav') === '1');
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const crumb = crumbs(loc.pathname);
  const ping = useQuery({ queryKey: ['ping'], queryFn: api.ping, refetchInterval: 60_000, retry: 0 });
  useEffect(() => { localStorage.setItem('mb-nav', collapsed ? '1' : '0'); }, [collapsed]);
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  const can = me.data?.can;
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => { const k = NEEDS[i.to]; return !k || !can || can[k]; }) })).filter((g) => g.items.length);

  const side = (
    <nav aria-label="Main" className="flex h-full flex-col">
      <div className={cx('flex h-14 items-center gap-2.5 px-4', collapsed && 'justify-center px-0')}>
        <img src="/favicon.svg" alt="" className="size-7 rounded-lg" />
        {collapsed ? null : <div className="leading-tight"><p className="text-[13px] font-semibold">Brij Command Centre</p><p className="text-[10px] text-[var(--muted)]">Mera Braj</p></div>}
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-2.5 pb-3 pt-1">
        {groups.map((g) => (
          <div key={g.label}>
            {collapsed ? <div className="mx-2 mb-1 h-px bg-[var(--line)]" /> : <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{g.label}</p>}
            <div className="space-y-0.5">{g.items.map((i) => <SideLink key={i.to} item={i} collapsed={collapsed} onNav={() => setOpen(false)} />)}</div>
          </div>
        ))}
      </div>
      <div className="border-t border-[var(--line)] p-2.5">
        <button onClick={() => setCollapsed((v) => !v)} className="hidden h-8 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-[var(--muted)] hover:bg-black/[.04] lg:flex dark:hover:bg-white/[.06]" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" />Collapse</>}
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex h-full flex-col"><div className="ambient" aria-hidden />
      {import.meta.env.DEV && fixturesOn() ? <div className="shrink-0 bg-warn px-3 py-0.5 text-center text-[11px] font-medium text-white">Test fixtures, not real data</div> : null}
      <div className="flex min-h-0 flex-1">
      <aside className={cx('side-surface hidden shrink-0 border-r border-[var(--line)] transition-[width] duration-200 lg:block', collapsed ? 'w-[60px]' : 'w-[248px]')}>{side}</aside>
      <AnimatePresence>
        {open ? (
          <>
            <motion.div className="fixed inset-0 z-40 bg-ink-950/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="side-surface fixed inset-y-0 left-0 z-50 w-[260px] border-r border-[var(--line)] lg:hidden" initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={spring}>{side}</motion.aside>
          </>
        ) : null}
      </AnimatePresence>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 min-w-0 items-center gap-3 border-b border-[var(--line)] bg-[var(--panel)]/75 px-4 backdrop-blur-md">
          <button className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="size-5" /></button>
          <div className="hidden min-w-0 shrink-0 whitespace-nowrap text-[13px] xl:block" aria-label="Breadcrumb">
            <span className="text-[var(--muted)]">{crumb?.group ?? 'Brij'}</span><span className="mx-1.5 text-[var(--muted)]">/</span><span className="font-semibold">{crumb?.label ?? 'Not found'}</span>
          </div>
          <button onClick={() => setPalette(true)} className="mx-auto flex h-9 w-full min-w-0 max-w-sm items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-[13px] text-[var(--muted)] transition hover:border-[var(--line-strong)]" aria-label="Search and commands">
            <Search className="size-4" /><span className="flex-1 truncate text-left">Search places, stories, pages…</span><Kbd>Ctrl K</Kbd>
          </button>
          <RangePicker />
          <span className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] text-[var(--muted)] 2xl:flex" title="Result of the last connection check">
            <span className={cx('size-1.5 rounded-full', ping.isError ? 'bg-bad' : ping.data ? 'bg-ok' : 'bg-ink-300')} />{ping.isError ? 'Offline' : ping.dataUpdatedAt ? `Live · ${ago(new Date(ping.dataUpdatedAt).toISOString())}` : 'Connecting'}
          </span>
          <div className="relative">
            <button onClick={() => setThemeMenu((v) => !v)} aria-haspopup="menu" aria-expanded={themeMenu} aria-label="Change theme" className="grid size-9 place-items-center rounded-lg text-[var(--muted)] hover:bg-black/[.05] dark:hover:bg-white/[.07]"><Palette className="size-4" /></button>
            <AnimatePresence>
              {themeMenu ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setThemeMenu(false)} />
                  <motion.ul role="menu" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring} className="absolute right-0 top-11 z-50 w-64 rounded-xl border border-[var(--line-strong)] bg-[var(--panel)] p-1.5 shadow-[var(--shadow-pop)]">
                    {THEMES.map((t) => (
                      <li key={t.id} role="none"><button role="menuitemradio" aria-checked={theme === t.id} onClick={() => { setTheme(t.id); setThemeMenu(false); }} className={cx('flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left', theme === t.id ? 'bg-saffron-400/15' : 'hover:bg-black/[.04] dark:hover:bg-white/[.06]')}>
                        <span className="flex -space-x-1">{t.swatch.map((c) => <span key={c} className="size-3.5 rounded-full border border-black/10" style={{ background: c }} />)}</span>
                        <span className="min-w-0"><span className="block text-[13px] font-medium">{t.name}</span><span className="block truncate text-[11px] text-[var(--muted)]">{t.tagline}</span></span>
                      </button></li>
                    ))}
                  </motion.ul>
                </>
              ) : null}
            </AnimatePresence>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden text-right leading-tight lg:block"><p className="max-w-[160px] truncate text-xs font-medium">{session?.user.email}</p>{me.data ? <Badge tone="brand">{ROLE_LABEL[me.data.role] ?? me.data.role}</Badge> : null}</div>
            <Button size="sm" variant="ghost" onClick={() => void signOut()} aria-label="Sign out" icon={<LogOut className="size-4" />} />
          </div>
        </header>
        <main id="main" className="min-h-0 flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div key={loc.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="mx-auto w-full max-w-[1400px] p-4 sm:p-6">
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      </div>
    </div>
  );
}
