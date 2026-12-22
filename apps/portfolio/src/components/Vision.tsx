import type { Content } from '@/lib/content';
import { Photo } from './Photo';

export function Vision({ c }: { c: Content }) {
  const v = c.vision;
  return (
    <section id="vision" data-parallax-root className="relative overflow-hidden bg-ivory py-24 md:py-44">
      <div className="mx-auto max-w-[1400px] px-5 md:px-10">
        <div className="grid items-center gap-14 lg:grid-cols-[1.25fr_.75fr]">
          <div>
            <p className="eyebrow text-brand" data-reveal>{v.eyebrow}</p>
            <blockquote className="font-display mt-6 text-[clamp(2rem,3.9vw,3.7rem)] font-medium leading-[1.12] text-maroon" data-reveal>
              <span aria-hidden className="mr-2 text-gold">“</span>{v.quote}
            </blockquote>
            <p className="mt-8 max-w-xl text-lg text-ink-soft" data-reveal>{v.body}</p>
          </div>
          <div data-mask className="relative mx-auto aspect-[720/636] w-full max-w-[460px] overflow-hidden rounded-[36px] bg-paper">
            <Photo data-mask-inner data-parallax="-0.1" id="barsana-radharani-2" locale={c.nav.other === 'हिन्दी' ? 'en' : 'hi'} sizes="(min-width: 1024px) 640px, 125vw" className="h-full w-full object-cover" />
          </div>
        </div>

        <ul className="mt-20 grid gap-px overflow-hidden rounded-3xl border border-maroon/15 bg-maroon/15 sm:grid-cols-2 lg:grid-cols-4" data-reveal>
          {v.principles.map((p, k) => (
            <li key={p.title} className="bg-ivory p-7">
              <span className="font-display text-sm text-brand">0{k + 1}</span>
              <h3 className="font-display mt-1 text-3xl font-medium text-maroon">{p.title}</h3>
              <p className="mt-2 text-[15px] text-ink-soft">{p.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm font-semibold text-ink-soft" data-reveal>{v.languages}</p>
      </div>
    </section>
  );
}
