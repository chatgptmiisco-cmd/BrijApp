import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, LogOut, Menu, Palette, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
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
    <NavLink to={item.to} end={item.to === '/' || item.to === '/analytics'} onClick={onNav} title={collapsed ? item.label : undefined} className={({ isActive }) => cx('group relative flex items-center rounded-[11px] text-[13px] tracking-[-0.005em] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-saffron-400/60', collapsed ? 'size-10 justify-center' : 'h-9 gap-3 px-3', isActive ? 'font-semibold text-[var(--text)]' : 'font-medium text-[var(--muted)] hover:text-[var(--text)]')}>
      {({ isActive }) => (
        <>
          {isActive
            ? <motion.span layoutId="nav-pill" transition={spring} className="absolute inset-0 rounded-[11px] bg-[var(--panel)] shadow-[0_1px_2px_rgb(24_22_19/0.06),0_6px_16px_-8px_rgb(24_22_19/0.18)] ring-1 ring-[var(--line-strong)]/70">{collapsed ? null : <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-saffron-400 to-saffron-600" />}</motion.span>
            : <span className="absolute inset-0 rounded-[11px] bg-[var(--text)]/[.045] opacity-0 transition-opacity duration-150 group-hover:opacity-100" />}
          <item.icon className={cx('relative size-[17px] shrink-0 transition-colors', isActive ? 'text-saffron-600' : 'text-[var(--muted)] group-hover:text-[var(--text)]')} strokeWidth={isActive ? 2 : 1.7} aria-hidden />
          {collapsed ? <span className="sr-only">{item.label}</span> : <span className="relative truncate">{item.label}</span>}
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
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v); } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); setCollapsed((v) => !v); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  const can = me.data?.can;
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => { const k = NEEDS[i.to]; return !k || !can || can[k]; }) })).filter((g) => g.items.length);

  const initial = (session?.user.email ?? '?').slice(0, 1).toUpperCase();
  const side = (
    <nav aria-label="Main" className="flex h-full flex-col">
      <div className={cx('flex items-center gap-3 px-4 pb-3 pt-4', collapsed && 'justify-center px-0')}>
        <span className="relative grid size-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-saffron-400 to-saffron-600 shadow-[0_8px_18px_-8px_var(--color-saffron-600)] ring-1 ring-white/25">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-6 rounded-md" />
        </span>
        {collapsed ? null : <div className="min-w-0 leading-tight"><p className="truncate text-[14px] font-semibold tracking-[-0.01em]">Brij Command Centre</p><p className="mt-0.5 text-[11px] font-medium text-[var(--muted)]">Mera Braj</p></div>}
      </div>
      <div className="side-scroll flex-1 space-y-6 overflow-y-auto px-3 pb-4 pt-2">
        {groups.map((g) => (
          <div key={g.label}>
            {collapsed ? <div className="mx-auto mb-2 h-px w-6 bg-[var(--line-strong)]" /> : <p className="mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]/70">{g.label}</p>}
            <div className={cx('space-y-0.5', collapsed && 'flex flex-col items-center')}>{g.items.map((i) => <SideLink key={i.to} item={i} collapsed={collapsed} onNav={() => setOpen(false)} />)}</div>
          </div>
        ))}
      </div>
      <div className="border-t border-[var(--line)] p-3">
        <div className={cx('flex items-center gap-2.5', collapsed && 'justify-center')}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-saffron-400 to-saffron-600 text-[13px] font-semibold text-[var(--accent-ink)] ring-2 ring-[var(--panel)]">{initial}</span>
          {collapsed ? null : <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-[12.5px] font-medium">{session?.user.email}</p><p className="mt-0.5 text-[11px] text-[var(--muted)]">{me.data ? ROLE_LABEL[me.data.role] ?? me.data.role : '…'}</p></div>}
        </div>
      </div>
    </nav>
  );

  return (
    <div className="flex h-full flex-col"><div className="ambient" aria-hidden />
      {import.meta.env.DEV && fixturesOn() ? <div className="shrink-0 bg-warn px-3 py-0.5 text-center text-[11px] font-medium text-white">Test fixtures, not real data</div> : null}
      <div className="flex min-h-0 flex-1">
      <aside className={cx('relative z-20 hidden shrink-0 p-3 pr-0 transition-[width] duration-200 lg:block', collapsed ? 'w-[84px]' : 'w-[264px]')}>
        <button onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'} className="group/handle absolute right-0 top-1/2 z-30 grid h-14 w-[18px] translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[var(--line-strong)] bg-[var(--panel)]/90 text-[var(--muted)] shadow-[0_6px_18px_-6px_rgb(0_0_0/0.35)] backdrop-blur-md transition-all duration-200 hover:w-6 hover:border-transparent hover:bg-gradient-to-b hover:from-saffron-400 hover:to-saffron-600 hover:text-[var(--accent-ink)] hover:shadow-[0_8px_22px_-6px_var(--color-saffron-500)] focus-visible:w-6"><ChevronLeft className={cx('size-3.5 transition-transform duration-300 group-hover/handle:scale-110', collapsed && 'rotate-180')} strokeWidth={2.4} /></button><div className="side-surface h-full overflow-hidden rounded-[22px] border border-[var(--line-strong)]/70 shadow-[0_1px_0_rgb(255_255_255/0.5)_inset,0_24px_48px_-28px_rgb(24_22_19/0.4)]">{side}</div></aside>
      <AnimatePresence>
        {open ? (
          <>
            <motion.div className="fixed inset-0 z-40 bg-ink-950/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="side-surface fixed inset-y-2 left-2 z-50 w-[264px] overflow-hidden rounded-3xl border border-[var(--line-strong)] shadow-[var(--shadow-pop)] lg:hidden" initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={spring}>{side}</motion.aside>
          </>
        ) : null}
      </AnimatePresence>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-30 flex h-14 shrink-0 min-w-0 items-center gap-3 border-b border-[var(--line)] bg-[var(--panel)]/75 px-4 backdrop-blur-md">
          <button className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="size-5" /></button>
          <button className="hidden size-9 place-items-center rounded-lg text-[var(--muted)] hover:bg-black/[.05] hover:text-[var(--text)] lg:grid dark:hover:bg-white/[.07]" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title="Toggle sidebar (Ctrl+B)" onClick={() => setCollapsed((v) => !v)}>{collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}</button>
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
        <main id="main" className="relative z-0 min-h-0 flex-1 overflow-y-auto">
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
