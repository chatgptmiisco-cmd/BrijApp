'use client';
import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

declare global {
  interface Window { __lenis?: Lenis }
}

/**
 * One place for page-wide motion: smooth scrolling (Lenis), scroll reveals, image mask reveals and parallax layers.
 * Elements opt in with data attributes (data-reveal, data-mask, data-parallax). Everything is skipped when the
 * visitor prefers reduced motion, and the pinned/horizontal sections have their own handling.
 */
export function Motion() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('js-ready');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) return () => root.classList.remove('js-ready');

    const fine = window.matchMedia('(pointer: fine)').matches;
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true, syncTouch: false, wheelMultiplier: fine ? 0.9 : 1 });
    window.__lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const id = a.getAttribute('href')!.slice(1);
      const target = id ? document.getElementById(id) : document.body;
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: 0, duration: 1.6, easing: (x) => 1 - Math.pow(1 - x, 4) });
      history.replaceState(null, '', `#${id}`);
    };
    document.addEventListener('click', onClick);

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        const d = Number(el.dataset.delay ?? 0);
        gsap.from(el, { y: 46, opacity: 0, duration: 1.1, delay: d, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
      });
      gsap.utils.toArray<HTMLElement>('[data-mask]').forEach((el) => {
        const img = el.querySelector<HTMLElement>('[data-mask-inner]');
        gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.4, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
        if (img) gsap.fromTo(img, { scale: 1.3 }, { scale: 1, duration: 1.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
      });
      gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => {
        const speed = Number(el.dataset.parallax);
        const host = (el.closest('[data-parallax-root]') as HTMLElement) ?? el;
        gsap.to(el, { yPercent: speed * 40, ease: 'none', scrollTrigger: { trigger: host, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      gsap.utils.toArray<HTMLElement>('[data-hero-fade]').forEach((el) => {
        gsap.to(el, { opacity: 0, y: -60, ease: 'none', scrollTrigger: { trigger: el.closest('section'), start: 'top top', end: '60% top', scrub: true } });
      });
    });

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    document.fonts?.ready.then(refresh);

    return () => {
      window.removeEventListener('load', refresh);
      document.removeEventListener('click', onClick);
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
      delete window.__lenis;
      root.classList.remove('js-ready');
    };
  }, []);
  return null;
}
