'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';

/** A button or link that leans towards the pointer. Off for touch screens and reduced motion. */
export function Magnetic({ children, href, className = '', strength = 0.35, onClick, ariaLabel }: { children: ReactNode; href: string; className?: string; strength?: number; onClick?: () => void; ariaLabel?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const inner = el.querySelector<HTMLElement>('[data-mag-inner]');
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
    const ixTo = inner ? gsap.quickTo(inner, 'x', { duration: 0.6, ease: 'power3.out' }) : null;
    const iyTo = inner ? gsap.quickTo(inner, 'y', { duration: 0.6, ease: 'power3.out' }) : null;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      xTo(dx * strength); yTo(dy * strength);
      ixTo?.(dx * strength * 0.4); iyTo?.(dy * strength * 0.4);
    };
    const leave = () => { xTo(0); yTo(0); ixTo?.(0); iyTo?.(0); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [strength]);
  return (
    <a ref={ref} href={href} onClick={onClick} aria-label={ariaLabel} className={`inline-flex min-h-[52px] items-center justify-center rounded-full px-8 text-[15px] font-bold tracking-wide will-change-transform ${className}`}>
      <span data-mag-inner className="inline-flex items-center gap-2">{children}</span>
    </a>
  );
}
