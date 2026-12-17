'use client';
import { useEffect, useRef, useState } from 'react';
import type { Content, FeatureId } from '@/lib/content';
import { REAL_SCREENS } from '@/lib/screenshots';
import { Phone, Shot } from './Phone';
import { AppScreen } from './screens';

const ART: Record<FeatureId, string> = {
  yatra: 'tile-journey', parivar: 'tile-parivar', seva: 'seva-cow', shravan: 'tile-shravan', passport: 'tile-passport', sankalp: 'tile-sankalp', bhakti: 'tulsi', bhajan: 'flute',
};
const WASH: Record<FeatureId, string> = {
  yatra: '#f3d7d0', parivar: '#efd9c4', seva: '#e8dcc0', shravan: '#dcbcc0', passport: '#ead9bf', sankalp: '#f4dcb4', bhakti: '#d9e0cf', bhajan: '#e8c9ce',
};

function Screen({ id }: { id: FeatureId }) {
  const real = REAL_SCREENS[id];
  return real ? <Shot src={real} /> : <AppScreen id={id} />;
}

function Status({ s, c }: { s: 'available' | 'rolling'; c: Content }) {
  const ok = s === 'available';
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[12px] font-bold tracking-wide ${ok ? 'bg-forest text-ivory' : 'border border-saffron/70 text-[#8a4e12]'}`}>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-gold-soft' : 'bg-saffron'}`} />
      {ok ? c.features.legendAvailable : c.features.legendRolling}
    </span>
  );
}

export function Features({ c }: { c: Content }) {
  const items = c.features.items;
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (!window.matchMedia('(min-width: 1024px)').matches) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i)); }),
      { rootMargin: '-45% 0px -45% 0px' },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const go = (i: number) => {
    const el = refs.current[i];
    if (!el) return;
    if (window.__lenis) window.__lenis.scrollTo(el, { offset: -window.innerHeight * 0.2, duration: 1.4 });
    else el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <section id="features" className="relative bg-ivory">
      <div className="mx-auto max-w-[1400px] px-5 pb-6 pt-24 md:px-10 md:pt-36">
        <p className="eyebrow text-brand" data-reveal>{c.features.eyebrow}</p>
        <h2 className="font-display display-lg mt-4 max-w-4xl font-medium text-maroon" data-reveal>{c.features.title}</h2>
        <p className="mt-5 max-w-xl text-lg text-ink-soft" data-reveal>{c.features.lead}</p>
      </div>

      <div className="mx-auto grid max-w-[1400px] gap-x-10 px-5 md:px-10 lg:grid-cols-[1fr_minmax(420px,1fr)]">
        <ol className="relative">
          {items.map((f, i) => (
            <li key={f.id} ref={(el) => { refs.current[i] = el; }} data-i={i} className="flex min-h-[70svh] items-center py-14 lg:min-h-[88vh]">
              <div className={`max-w-[34rem] transition-opacity duration-700 ${active === i ? 'lg:opacity-100' : 'lg:opacity-35'}`}>
                <div className="flex items-center gap-4">
                  <span className="font-display text-5xl font-medium text-[#7f6026]">{String(i + 1).padStart(2, '0')}</span>
                  <Status s={f.status} c={c} />
                </div>
                <h3 className="font-display display-md mt-5 font-medium text-maroon">{f.name}</h3>
                <p lang={c.nav.other === 'हिन्दी' ? 'hi' : 'en'} className="font-display mt-1 text-xl italic text-brand">{f.native}</p>
                <p className="font-display mt-6 text-2xl text-ink md:text-[28px]">{f.line}</p>
                <p className="mt-4 text-[17px] text-ink-soft">{f.body}</p>
                <ul className="mt-6 space-y-3 text-[15px] text-ink">
                  {f.points.map((p) => (
                    <li key={p} className="flex gap-3"><span aria-hidden className="mt-[0.7em] h-px w-5 shrink-0 bg-brand" />{p}</li>
                  ))}
                </ul>
                <div className="mt-10 flex justify-center lg:hidden">
                  <div className="relative w-[64vw] max-w-[270px] rounded-[40px] p-5" style={{ background: WASH[f.id] }}>
                    <Phone label={`${f.name} screen`}><Screen id={f.id} /></Phone>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="relative hidden lg:block" aria-hidden={false}>
          <div className="sticky top-[9vh] flex h-[82vh] items-center justify-center">
            <div className="absolute inset-x-[4%] inset-y-[4%] rounded-[56px] transition-colors duration-700" style={{ background: WASH[items[active].id] }} />
            {/* painted accent that changes with the feature */}
            {items.map((f, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f.id} src={`/img/${ART[f.id]}.webp`} alt="" className={`absolute bottom-[8%] right-[3%] w-[24%] max-w-[170px] mix-blend-multiply transition-all duration-700 ${active === i ? 'translate-y-0 opacity-90' : 'translate-y-6 opacity-0'}`} />
            ))}
            <div className="relative h-[72vh] max-h-[760px]" style={{ aspectRatio: '390 / 844' }}>
              {items.map((f, i) => (
                <div
                  key={f.id}
                  className="absolute inset-0 transition-all duration-700 [transition-timing-function:var(--ease-out-expo)]"
                  style={{ opacity: active === i ? 1 : 0, transform: `translateY(${active === i ? 0 : i < active ? -60 : 60}px) scale(${active === i ? 1 : 0.94}) rotate(${active === i ? 0 : i < active ? -3 : 3}deg)`, pointerEvents: active === i ? 'auto' : 'none' }}
                >
                  <Phone className="h-full w-full" label={`${f.name} screen`}><Screen id={f.id} /></Phone>
                </div>
              ))}
            </div>
            <nav aria-label={c.features.title} className="absolute right-0 top-1/2 flex -translate-y-1/2 flex-col gap-3">
              {items.map((f, i) => (
                <button key={f.id} type="button" onClick={() => go(i)} aria-label={f.name} aria-current={active === i} className="group grid h-6 w-6 place-items-center">
                  <span className={`block rounded-full transition-all duration-500 ${active === i ? 'h-3 w-3 bg-brand' : 'h-2 w-2 bg-maroon/30 group-hover:bg-maroon/60'}`} />
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>

      <p className="mx-auto max-w-[1400px] px-5 pb-24 pt-4 text-[13px] text-ink-soft md:px-10">{c.features.legend}</p>
    </section>
  );
}
