import { AnimatePresence, motion } from 'motion/react';
import { Activity, BookOpenText, LayoutDashboard, LogOut, Menu, Mic2, Moon, ScrollText, Smartphone, Sun, ToggleRight, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth.tsx';
import { useTheme } from '../hooks/useTheme.ts';
import { cx } from './ui.tsx';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/installs', label: 'Installs', icon: Smartphone },
  { to: '/studio', label: 'Bhajan Studio', icon: Mic2 },
  { to: '/content', label: 'Content', icon: BookOpenText },
  { to: '/flags', label: 'Feature flags', icon: ToggleRight },
  { to: '/audit', label: 'Audit trail', icon: ScrollText },
] as const;

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <img src="/favicon.svg" alt="" className="size-9 rounded-xl shadow-sm" />
      <div className="leading-tight">
        <p className="font-display text-lg font-semibold text-maroon-800 dark:text-gold-300">Mera Braj</p>
        <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-widest text-ink-400"><Activity className="size-3" aria-hidden />Admin</p>
      </div>
    </div>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="mt-8 space-y-1">
      {NAV.map(({ to, label, icon: Icon, ...rest }) => (
        <NavLink key={to} to={to} end={'end' in rest} onClick={onNavigate} className="relative block">
          {({ isActive }) => (
            <span className={cx('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition', isActive ? 'text-maroon-700 dark:text-gold-300' : 'text-ink-500 hover:text-ink-900 dark:hover:text-ink-100')}>
              {isActive ? <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-maroon-50 dark:bg-white/5" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
              <Icon className="relative size-[18px]" aria-hidden />
              <span className="relative">{label}</span>
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export function Shell() {
  const { session, signOut } = useAuth();
  const { mode, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  return (
    <div className="flex min-h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-ink-200/70 bg-white/70 p-4 backdrop-blur dark:border-white/10 dark:bg-ink-900/60 lg:flex">
        <Brand />
        <Nav />
        <div className="mt-auto space-y-2 text-sm">
          <p className="truncate px-3 text-xs text-ink-400">{session?.user.email}</p>
          <button onClick={() => void signOut()} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-ink-500 transition hover:bg-ink-100 dark:hover:bg-white/5"><LogOut className="size-[18px]" aria-hidden />Sign out</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink-200/70 bg-ink-50/80 px-4 backdrop-blur dark:border-white/10 dark:bg-ink-950/70 lg:px-8">
          <button className="rounded-lg p-2 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="size-5" /></button>
          <div className="hidden lg:block" />
          <button onClick={toggle} aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} className="rounded-xl p-2 text-ink-500 transition hover:bg-ink-100 dark:hover:bg-white/5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={mode} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }} className="block">
                {mode === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </header>

        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 lg:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={loc.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <AnimatePresence>
        {open ? (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-white p-4 shadow-2xl dark:bg-ink-900 lg:hidden" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', stiffness: 360, damping: 36 }}>
              <div className="flex items-center justify-between"><Brand /><button aria-label="Close menu" className="rounded-lg p-2" onClick={() => setOpen(false)}><X className="size-5" /></button></div>
              <Nav onNavigate={() => setOpen(false)} />
              <button onClick={() => void signOut()} className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-500"><LogOut className="size-[18px]" />Sign out</button>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
