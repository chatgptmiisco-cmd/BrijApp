'use client';
import { useState } from 'react';
import type { Content } from '@/lib/content';
import { Photo } from './Photo';

export function Heritage({ c }: { c: Content }) {
  const h = c.heritage;
  const [i, setI] = useState(0);
  return (
    <section id="heritage" className="relative bg-paper py-24 md:py-40">
      <div className="mx-auto max-w-[1400px] px-5 md:px-10">
        <p className="eyebrow text-brand" data-reveal>{h.eyebrow}</p>
        <div className="mt-4 grid gap-6 lg:grid-cols-2 lg:items-end">
          <h2 className="font-display display-lg font-medium text-maroon" data-reveal>{h.title}</h2>
          <p className="max-w-lg text-lg text-ink-soft lg:justify-self-end" data-reveal>{h.lead}</p>
        </div>

        <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <div role="tablist" aria-label={h.title} className="flex gap-2 overflow-x-auto pb-2 lg:block lg:overflow-visible">
            {h.items.map((it, k) => (
              <button
                key={it.id} role="tab" id={`tab-${it.id}`} aria-selected={i === k} aria-controls="heritage-panel"
                onClick={() => setI(k)} onMouseEnter={() => window.matchMedia('(hover:hover)').matches && setI(k)}
                className={`group flex shrink-0 items-baseline gap-4 whitespace-nowrap rounded-full border px-5 py-2 text-left transition-colors lg:w-full lg:rounded-none lg:border-0 lg:border-b lg:px-0 lg:py-5 ${i === k ? 'border-maroon bg-maroon text-ivory lg:border-maroon/40 lg:bg-transparent lg:text-maroon' : 'border-maroon/25 text-ink-soft hover:text-maroon lg:border-maroon/15'}`}
              >
                <span aria-hidden className="hidden w-8 text-sm font-bold tracking-widest text-brand lg:block">{String(k + 1).padStart(2, '0')}</span>
                <span className={`font-display text-xl transition-transform duration-500 lg:text-[clamp(1.8rem,3.2vw,2.8rem)] ${i === k ? 'lg:translate-x-3' : ''}`}>{it.label}</span>
              </button>
            ))}
          </div>

          <div id="heritage-panel" role="tabpanel" aria-labelledby={`tab-${h.items[i].id}`}>
            <div className="relative mx-auto aspect-[4/3.1] w-full max-w-[600px] overflow-hidden rounded-[28px] bg-maroon/10 shadow-[0_40px_80px_-30px_rgba(69,31,40,.5)]">
              {h.items.map((it, k) => (
                <Photo key={it.id} id={it.art} locale={c.nav.other === 'हिन्दी' ? 'en' : 'hi'} sizes="(min-width: 1024px) 830px, 125vw" className="absolute inset-0 h-full w-full object-cover transition-[clip-path,transform] duration-[900ms] [transition-timing-function:var(--ease-out-expo)]" style={{ clipPath: k === i ? 'inset(0 0 0 0)' : 'inset(0 0 100% 0)', transform: k === i ? 'scale(1)' : 'scale(1.15)', zIndex: k === i ? 2 : 1 }} />
              ))}
            </div>
            <div className="mx-auto mt-6 max-w-[600px]">
              <h3 className="font-display text-3xl font-medium text-maroon">{h.items[i].title}</h3>
              <p className="mt-2 text-[17px] text-ink-soft">{h.items[i].body}</p>
              {h.items[i].note ? <p className="mt-3 inline-block rounded-full bg-forest px-4 py-1.5 text-[13px] font-bold text-ivory">{h.items[i].note}</p> : null}
            </div>
          </div>
        </div>
        <p className="mt-14 max-w-2xl text-[13px] text-ink-soft">{h.source}</p>
      </div>
    </section>
  );
}
