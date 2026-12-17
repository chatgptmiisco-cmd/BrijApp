import type { Content } from '@/lib/content';
import { Phone } from './Phone';
import { AppScreen } from './screens';
import { Photo } from './Photo';

export function Seva({ c }: { c: Content }) {
  const s = c.seva;
  return (
    <section id="seva" data-parallax-root className="relative isolate overflow-hidden bg-forest py-24 text-ivory md:py-40">
      <div aria-hidden className="absolute -right-[10%] top-[-10%] -z-10 h-[70vw] max-h-[900px] w-[70vw] max-w-[900px] rounded-full bg-[radial-gradient(circle,rgba(197,164,109,.28),transparent_65%)]" />
      <div className="mx-auto grid max-w-[1400px] items-center gap-16 px-5 md:px-10 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          <p className="eyebrow text-gold-soft" data-reveal>{s.eyebrow}</p>
          <h2 className="font-display display-lg mt-4 max-w-3xl font-medium" data-reveal>{s.title}</h2>
          <p className="mt-6 max-w-xl text-lg text-ivory/80" data-reveal>{s.lead}</p>

          <ul className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-ivory/15 bg-ivory/15 sm:grid-cols-2" data-reveal>
            {s.ways.map((w, k) => (
              <li key={w.name} className="bg-forest-deep/70 p-6">
                <span className="font-display text-sm text-gold-soft">0{k + 1}</span>
                <p className="font-display mt-1 text-3xl font-medium">{w.name}</p>
                <p className="mt-1 text-[15px] text-ivory/70">{w.line}</p>
              </li>
            ))}
          </ul>

          <ul className="mt-8 flex flex-wrap gap-2" data-reveal>
            {s.categories.map((x) => <li key={x} className="rounded-full border border-ivory/25 px-4 py-1.5 text-[13px] font-semibold text-ivory/85">{x}</li>)}
          </ul>

          <div className="mt-10 max-w-xl rounded-3xl bg-ivory p-6 text-ink md:p-8" data-reveal>
            <p className="font-display text-3xl font-medium text-maroon">{s.no}</p>
            <p className="mt-2 text-[16px] text-ink-soft">{s.noBody}</p>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[380px]" data-reveal>
          <span className="absolute -bottom-8 -left-12 z-10 block aspect-square w-[48%] overflow-hidden rounded-full border-[6px] border-forest shadow-2xl" data-parallax="-0.2"><Photo id="seva-cow" alt="" sizes="270px" className="absolute inset-0 h-full w-full object-cover" /></span>
          <Phone className="floaty" label="Meri Seva screen"><AppScreen id="seva" /></Phone>
        </div>
      </div>
    </section>
  );
}
