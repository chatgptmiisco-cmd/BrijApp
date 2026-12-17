'use client';
import { useState } from 'react';
import type { Content } from '@/lib/content';
import { Photo } from './Photo';

export function Shravan({ c }: { c: Content }) {
  const [i, setI] = useState(0);
  const s = c.shravan;
  const bars = Array.from({ length: 56 }, (_, k) => k);
  return (
    <section id="shravan" data-parallax-root className="relative isolate overflow-hidden bg-ink py-24 text-ivory md:py-40">
      {/* atmosphere: the current story's painting, blurred, drifting */}
      {s.stories.map((st, k) => (
        <Photo key={st.art} id={st.art} alt="" sizes="480px" data-parallax={k === i ? '-0.15' : undefined} className={`absolute inset-0 -z-10 h-full w-full scale-125 object-cover blur-[60px] transition-opacity duration-1000 ${k === i ? 'opacity-35' : 'opacity-0'}`} />
      ))}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_30%_20%,rgba(28,24,21,.2),rgba(28,24,21,.92)_70%)]" />

      <div className="mx-auto grid max-w-[1400px] items-center gap-14 px-5 md:px-10 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <p className="eyebrow text-saffron" data-reveal>{s.eyebrow}</p>
          <h2 className="font-display display-lg mt-4 font-medium" data-reveal>{s.title}</h2>
          <p className="mt-6 max-w-lg text-lg text-ivory/75" data-reveal>{s.lead}</p>
          <ul className="mt-9 flex flex-wrap gap-2" data-reveal>
            {s.chips.map((x) => <li key={x} className="rounded-full border border-ivory/25 px-4 py-1.5 text-[13px] font-semibold text-ivory/80">{x}</li>)}
          </ul>
          <p className="mt-10 max-w-lg border-l border-gold/60 pl-5 text-[14px] text-ivory/65" data-reveal>{s.truth}</p>
          <p className="mt-4 max-w-lg pl-5 text-[13px] text-ivory/55" data-reveal>{s.artNote}</p>
        </div>

        <div className="relative" data-reveal>
          <div className="rounded-[36px] border border-ivory/15 bg-ivory/[.06] p-5 shadow-[0_50px_100px_-30px_rgba(0,0,0,.7)] backdrop-blur-xl md:p-7">
            <div className="grid gap-6 sm:grid-cols-[200px_1fr] sm:items-end">
              <div className="relative aspect-square w-full max-w-[220px] overflow-hidden rounded-[24px] sm:max-w-none">
                {s.stories.map((st, k) => (
                  <Photo key={st.art} id={st.art} locale={c.nav.other === 'हिन्दी' ? 'en' : 'hi'} sizes="330px" className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ${k === i ? 'scale-100 opacity-100' : 'scale-110 opacity-0'}`} />
                ))}
              </div>
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[.2em] text-gold-soft">{s.nowPlaying}</p>
                <p className="font-display mt-1 text-4xl font-medium md:text-5xl">{s.stories[i].name}</p>
                <p className="text-[15px] text-ivory/65">{s.stories[i].where} · {s.readAloud}</p>
              </div>
            </div>
            <div data-wave aria-hidden className="mt-8 flex h-20 items-center gap-[3px]">
              {bars.map((k) => (
                <span key={k} className="block flex-1 origin-center rounded-full bg-gradient-to-t from-saffron to-gold-soft" style={{ height: `${28 + ((k * 37) % 60)}%`, animation: `bar ${1.1 + ((k * 13) % 9) / 10}s ease-in-out ${(k % 11) * -0.2}s infinite` }} />
              ))}
            </div>
            <ul className="mt-7 grid gap-2">
              {s.stories.map((st, k) => (
                <li key={st.name}>
                  <button type="button" onClick={() => setI(k)} aria-pressed={i === k} className={`flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left transition-colors ${i === k ? 'bg-ivory/12' : 'hover:bg-ivory/8'}`}>
                    <span className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-xl"><Photo id={st.art} alt="" sizes="96px" className="absolute inset-0 h-full w-full object-cover" /></span>
                    <span className="flex-1"><span className="block text-[16px] font-bold">{st.name}</span><span className="block text-[13px] text-ivory/60">{st.where}</span></span>
                    <span aria-hidden className={`h-2 w-2 rounded-full ${i === k ? 'bg-saffron' : 'bg-ivory/25'}`} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
