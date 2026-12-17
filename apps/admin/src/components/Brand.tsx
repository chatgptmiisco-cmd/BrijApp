import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '../ds/ui.tsx';
import { MODULE_ART, THEMES, art, type ThemeDef } from '../lib/themes.ts';

/** Moves a picture slower than the page: scroll (of the main pane) and pointer parallax, off for reduced motion. */
export function useParallax(strength = 24) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    const img = el.querySelector<HTMLElement>('.hero-img');
    if (!img) return;
    const pane = document.getElementById('main');
    let raf = 0; let mx = 0; let sy = 0;
    const paint = () => { raf = 0; img.style.transform = `translate3d(${mx * strength * -0.5}px, ${sy * 0.18 + 0}px, 0) scale(1.04)`; };
    const queue = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const onScroll = () => { sy = Math.min(pane?.scrollTop ?? 0, 400); queue(); };
    const onMove = (e: PointerEvent) => { const r = el.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; queue(); };
    pane?.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('pointermove', onMove);
    return () => { pane?.removeEventListener('scroll', onScroll); el.removeEventListener('pointermove', onMove); if (raf) cancelAnimationFrame(raf); };
  }, [reduce, strength]);
  return ref;
}

/** Panoramic banner. The picture is local, the text sits on a theme-coloured scrim so it stays readable. */
export function Hero({ img, className, children, tall }: { img: string; className?: string; children: ReactNode; tall?: boolean }) {
  const ref = useParallax();
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className={cx('hero shadow-[var(--shadow-pop)]', tall ? 'min-h-[280px]' : 'min-h-[150px]', className)}>
      <img className="hero-img" src={art(img)} srcSet={`${art(img, 'sm')} 640w, ${art(img)} 1600w`} sizes="(max-width: 900px) 100vw, 1200px" alt="" decoding="async" fetchPriority={tall ? 'high' : 'auto'} />
      <div className="hero-glow" aria-hidden />
      {children}
    </motion.div>
  );
}

/** Header for a module page: its own picture and eyebrow, but the same structure everywhere. */
export function ModuleBanner({ module, title, sub, actions }: { module: keyof typeof MODULE_ART; title: string; sub?: ReactNode; actions?: ReactNode }) {
  const m = MODULE_ART[module]!;
  return (
    <Hero img={m.img} className="mb-5">
      <div className="flex flex-wrap items-end justify-between gap-4 p-5 sm:p-7">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">{m.eyebrow}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{title}</h1>
          {sub ? <p className="mt-1.5 text-[13px] leading-relaxed text-white/85">{sub}</p> : null}
        </div>
        {actions ? <div className="flex items-center gap-2 [&_button]:border-white/30 [&_button]:bg-white/90 [&_button]:text-ink-900 [&>span]:!bg-white/90 [&>span]:!text-ink-900">{actions}</div> : null}
      </div>
    </Hero>
  );
}

/** A miniature of the admin drawn with one theme's own tokens, so a theme can be judged before it is chosen. */
export function ThemePreview({ t, active, onPick }: { t: ThemeDef; active: boolean; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={active} aria-label={`${t.name} theme: ${t.tagline}`} className={cx('group w-full overflow-hidden rounded-2xl border text-left transition', active ? 'border-saffron-500 ring-2 ring-saffron-400/40' : 'border-[var(--line-strong)] hover:border-saffron-300')}>
      <div data-theme={t.id} className="relative flex h-36 text-[var(--text)]" style={{ background: 'var(--bg)' }}>
        <div className="side-surface w-[22%] border-r border-[var(--line)] p-2">
          <div className="mb-2 h-2 w-8 rounded-full bg-saffron-500" />
          {[0, 1, 2, 3].map((i) => <div key={i} className={cx('mb-1.5 h-1.5 rounded-full', i === 0 ? 'bg-saffron-400/60' : 'bg-[var(--line-strong)]')} style={{ width: `${70 - i * 8}%` }} />)}
        </div>
        <div className="min-w-0 flex-1 p-2">
          <div className="hero relative mb-2 h-12 rounded-lg"><img className="hero-img" src={art(t.hero, 'sm')} alt="" loading="lazy" /><div className="absolute bottom-1.5 left-2 h-1.5 w-14 rounded-full bg-white/80" /></div>
          <div className="grid grid-cols-3 gap-1.5">{[0, 1, 2].map((i) => <div key={i} className="rounded-md border border-[var(--line)] bg-[var(--panel)] p-1.5"><div className="h-1 w-6 rounded-full bg-[var(--muted)]/50" /><div className="mt-1.5 h-2 w-8 rounded-full bg-[var(--text)]/80" /><div className="mt-1.5 h-3 rounded-sm" style={{ background: `linear-gradient(90deg, var(--c${i + 1}), transparent)` }} /></div>)}</div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 bg-[var(--panel)] px-3.5 py-2.5">
        <div><p className="text-[13px] font-semibold">{t.name}</p><p className="text-[11px] text-[var(--muted)]">{t.tagline}</p></div>
        <div className="flex -space-x-1">{t.swatch.map((c) => <span key={c} className="size-4 rounded-full border border-black/10" style={{ background: c }} />)}</div>
      </div>
    </button>
  );
}
export { THEMES };
