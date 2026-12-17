'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import type { Content } from '@/lib/content';
import { HOME_SHOT } from '@/lib/screenshots';
import { Magnetic } from './Magnetic';
import { Phone, Shot } from './Phone';
import { AppScreen } from './screens';

export function Hero({ c }: { c: Content }) {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el || !window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ry = gsap.quickTo(el, 'rotationY', { duration: 1.2, ease: 'power3.out' });
    const rx = gsap.quickTo(el, 'rotationX', { duration: 1.2, ease: 'power3.out' });
    const move = (e: PointerEvent) => {
      ry(-14 + (e.clientX / window.innerWidth - 0.5) * 12);
      rx(4 - (e.clientY / window.innerHeight - 0.5) * 8);
    };
    gsap.set(el, { rotationY: -14, rotationX: 4, transformPerspective: 1600 });
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, []);

  let i = 0;
  return (
    <section id="top" data-parallax-root className="relative isolate flex min-h-[100svh] items-center overflow-hidden bg-maroon-deep text-ivory">
      {/* sky */}
      <div aria-hidden className="absolute inset-0 -z-30 bg-[linear-gradient(180deg,#240e14_0%,#451f28_52%,#7b2c32_88%,#a4452f_100%)]" />
      <div aria-hidden className="absolute -z-20 h-[70vw] w-[70vw] max-h-[900px] max-w-[900px] rounded-full bg-[radial-gradient(circle,rgba(216,139,57,.55),rgba(216,139,57,0)_62%)] [animation:glow_7s_ease-in-out_infinite] left-[44%] bottom-[-30%]" />
      {/* the painting, far layer */}
      <div aria-hidden data-parallax="-0.25" className="absolute inset-y-0 right-0 -z-10 w-full lg:w-[68%]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/hero.webp" alt="" fetchPriority="high" className="enter-fade h-full w-full object-cover object-[72%_50%] opacity-45 [--d:200ms] [mask-image:linear-gradient(90deg,transparent,#000_38%,#000)] lg:opacity-80" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(36,14,20,.7),rgba(36,14,20,.55)_45%,rgba(36,14,20,.9))] lg:bg-[linear-gradient(180deg,rgba(36,14,20,.35),rgba(36,14,20,0)_40%,rgba(36,14,20,.7))]" />
      </div>
      {/* village skyline, near layer */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img aria-hidden src="/img/skyline.webp" alt="" data-parallax="0.12" className="pointer-events-none absolute bottom-0 left-0 -z-10 w-full min-w-[900px] opacity-40 mix-blend-screen" />

      <div className="relative mx-auto grid w-full max-w-[1400px] items-center gap-10 px-5 pb-20 pt-28 md:px-10 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
        <div data-hero-fade>
          <p className="eyebrow enter text-gold-soft [--d:100ms]">{c.hero.eyebrow}</p>
          <h1 className="font-display display-xl mt-5 font-medium">
            {c.hero.lines.map((line, li) => (
              <span key={li} className="block">
                {line.split(' ').map((w) => (
                  <span key={`${li}-${w}-${i}`} className="word-mask mr-[0.22em]"><span style={{ ['--i' as string]: i++ }}>{li === 2 ? <em className="not-italic text-gold-soft">{w}</em> : w}</span></span>
                ))}
              </span>
            ))}
          </h1>
          <p lang={c.nav.other === 'हिन्दी' ? 'hi' : 'en'} className="font-display enter mt-6 text-[clamp(1.5rem,2.6vw,2.3rem)] italic text-saffron [--d:1100ms]">{c.hero.native}</p>
          <p className="enter mt-6 max-w-[34rem] text-[17px] text-ivory/80 [--d:1250ms] md:text-lg">{c.hero.lead}</p>
          <div className="enter mt-9 flex flex-wrap items-center gap-4 [--d:1400ms]">
            <Magnetic href="#download" className="bg-gradient-to-br from-[#f7e5b0] to-[#e2bc6c] text-maroon shadow-[0_14px_40px_-10px_rgba(226,188,108,.6)]">{c.hero.primary}</Magnetic>
            <Magnetic href="#features" className="border border-ivory/45 text-ivory hover:bg-ivory/10">{c.hero.secondary}</Magnetic>
          </div>
        </div>

        <div className="enter-fade relative mx-auto h-[min(78vw,520px)] w-full max-w-[560px] [--d:700ms] lg:h-[600px] lg:max-w-none" style={{ perspective: 1600 }}>
          <div ref={stage} className="absolute inset-0 [transform-style:preserve-3d]" style={{ transform: 'rotateY(-14deg) rotateX(4deg)' }}>
            <div className="floaty absolute left-[1%] top-[18%] w-[31%] opacity-95 [--fd:1.2s] [--r:-6deg] lg:top-[16%] lg:w-[34%]" style={{ transform: 'translateZ(-60px) rotate(-6deg)' }}>
              <Phone label="Meri Seva screen"><AppScreen id="seva" /></Phone>
            </div>
            <div className="floaty absolute left-1/2 top-0 w-[40%] -translate-x-1/2 [--fd:0s] lg:w-[41%]" style={{ transform: 'translateZ(40px)' }}>
              <Phone label="Mera Brij Home screen"><Shot src={HOME_SHOT} /></Phone>
            </div>
            <div className="floaty absolute right-[1%] top-[24%] w-[31%] opacity-95 [--fd:2.2s] [--r:6deg] lg:top-[22%] lg:w-[34%]" style={{ transform: 'translateZ(-40px) rotate(6deg)' }}>
              <Phone label="Naam Jap screen"><AppScreen id="sankalp" /></Phone>
            </div>
          </div>
        </div>
      </div>

      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-b from-transparent to-maroon" />

      <div data-hero-fade className="enter-fade absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[11px] font-bold uppercase tracking-[.3em] text-ivory/60 [--d:2200ms] md:flex">
        {c.hero.scroll}
        <span className="relative h-10 w-px overflow-hidden bg-ivory/20"><span className="absolute inset-x-0 top-0 h-1/2 bg-gold [animation:float_2.4s_ease-in-out_infinite]" /></span>
      </div>
    </section>
  );
}
