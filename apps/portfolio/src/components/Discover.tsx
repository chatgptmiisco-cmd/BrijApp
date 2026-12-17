'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Content } from '@/lib/content';
import { Photo } from './Photo';

gsap.registerPlugin(ScrollTrigger);

/**
 * Horizontal storytelling. On wide screens with motion allowed the section is pinned and the track slides sideways
 * as you scroll down; on phones and with reduced motion it is a normal swipeable, snapping row.
 */
export function Discover({ c }: { c: Content }) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const s = section.current, t = track.current;
    if (!s || !t) return;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      s.dataset.pinned = '1';
      const dist = () => Math.max(0, t.scrollWidth - window.innerWidth);
      const tween = gsap.to(t, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: { trigger: s, start: 'top top', end: () => `+=${dist() * 1.05}`, pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate: (self) => { if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`; } },
      });
      // each painting drifts a little against the scroll for depth
      t.querySelectorAll<HTMLElement>('[data-drift]').forEach((el) => {
        gsap.fromTo(el, { xPercent: -8 }, { xPercent: 8, ease: 'none', scrollTrigger: { trigger: el.closest('[data-panel]'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      });
      return () => { delete s.dataset.pinned; };
    });
    return () => mm.revert();
  }, []);

  return (
    <section id="explore" ref={section} className="relative overflow-hidden bg-maroon text-ivory">
      <div className="flex min-h-[100svh] flex-col justify-center py-24 md:pb-8 md:pt-24">
        <div className="mx-auto w-full max-w-[1400px] px-5 md:px-10">
          <p className="eyebrow text-gold-soft" data-reveal>{c.discover.eyebrow}</p>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
            <h2 className="font-display display-lg max-w-3xl font-medium" data-reveal>{c.discover.title}</h2>
            <p className="max-w-md text-[17px] text-ivory/75" data-reveal data-delay="0.1">{c.discover.lead}</p>
          </div>
        </div>
        <div className="snap-track mt-10 overflow-x-auto [scroll-snap-type:x_mandatory] md:mt-12">
          <div ref={track} className="flex w-max gap-5 px-5 pb-4 md:gap-8 md:px-10 md:pr-[10vw]">
            {c.discover.places.map((p, i) => (
              <article key={p.id} data-panel className="group/card relative h-[58svh] min-h-[420px] w-[78vw] max-w-[360px] shrink-0 snap-center overflow-hidden rounded-[28px] md:h-[56svh] md:w-[34vw] md:max-w-[520px]" style={{ background: p.tint }}>
                {p.art ? (
                  <div className="absolute inset-0 overflow-hidden">
                    <Photo data-drift id={`${p.art}-sq`} locale={c.nav.other === 'हिन्दी' ? 'en' : 'hi'} sizes="(min-width: 900px) 640px, max(92vw, 62svh)" className="absolute left-[-9%] h-full w-[118%] max-w-none object-cover transition-transform duration-[1400ms] [transition-timing-function:var(--ease-out-expo)] group-hover/card:scale-[1.04]" />
                    <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 46%, ${p.tint}b3 74%, ${p.tint}f0 100%)` }} />
                  </div>
                ) : null}
                <span aria-hidden className="font-display pointer-events-none absolute right-5 top-3 text-[110px] font-semibold leading-none text-ivory/30 [text-shadow:0_2px_24px_rgba(0,0,0,.4)]">{String(i + 1).padStart(2, '0')}</span>
                <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
                  <p className="font-display text-[clamp(2.4rem,4vw,3.8rem)] font-medium leading-[1.05] text-gold-soft">{p.name}</p>
                  <p className="font-display text-xl italic text-ivory/70" lang={c.nav.other === 'हिन्दी' ? 'hi' : 'en'}>{p.native}</p>
                  <p className="mt-3 max-w-[30rem] text-[15px] leading-relaxed text-ivory/90">{p.line}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
        <div className="mx-auto mt-8 w-full max-w-[1400px] px-5 md:px-10">
          <div className="flex items-center gap-4 text-[12px] font-bold uppercase tracking-[.2em] text-ivory/55">
            <span>{c.discover.hint}</span>
            <span className="relative h-px flex-1 bg-ivory/20"><span ref={bar} className="absolute inset-0 origin-left scale-x-0 bg-gold" /></span>
          </div>
        </div>
      </div>
    </section>
  );
}
