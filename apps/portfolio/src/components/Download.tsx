import type { Content } from '@/lib/content';
import { HOME_SHOT } from '@/lib/screenshots';
import { Phone, Shot } from './Phone';
import { AppScreen } from './screens';
import { Photo } from './Photo';

function Store({ label, soon }: { label: string; soon: string }) {
  return (
    <div aria-disabled="true" className="flex min-h-[60px] min-w-[210px] cursor-not-allowed items-center gap-3 rounded-2xl border border-ivory/35 bg-ivory/10 px-5 py-2 text-left opacity-90">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
      <span><span className="block text-[15px] font-bold leading-tight">{label}</span><span className="block text-[12px] text-ivory/70">{soon}</span></span>
    </div>
  );
}

function WebApp({ label, open, href }: { label: string; open: string; href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener" className="flex min-h-[60px] min-w-[210px] items-center gap-3 rounded-2xl bg-gradient-to-br from-[#f7e5b0] to-[#e2bc6c] px-5 py-2 text-left text-maroon shadow-[0_14px_40px_-10px_rgba(226,188,108,.6)] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18" /><path d="M12 3a14 14 0 0 0 0 18" /></svg>
      <span><span className="block text-[15px] font-bold leading-tight">{label}</span><span className="block text-[12px] opacity-75">{open}</span></span>
    </a>
  );
}

export function Download({ c }: { c: Content }) {
  const d = c.download;
  return (
    <section id="download" data-parallax-root className="relative isolate overflow-hidden bg-maroon-deep pt-24 text-ivory md:pt-40">
      <div aria-hidden className="absolute inset-0 -z-30 bg-[linear-gradient(180deg,#2e1219_0%,#5d2230_55%,#b5532f_86%,#e39a52_100%)]" />
      <div aria-hidden data-parallax="-0.15" className="absolute inset-x-0 -bottom-[6%] -z-20 h-[78%] [mask-image:linear-gradient(180deg,transparent,#000_42%)]">
        <Photo id="radhakund" alt="" sizes="max(110vw, 190vh)" focal="50% 62%" className="absolute inset-0 h-full w-full object-cover opacity-85" />
      </div>
      <div aria-hidden className="absolute bottom-[8%] left-1/2 -z-10 h-[46vw] max-h-[520px] w-[46vw] max-w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,226,160,.9),rgba(255,226,160,0)_65%)] [animation:glow_8s_ease-in-out_infinite]" />

      <div className="mx-auto max-w-[1400px] px-5 text-center md:px-10">
        <p className="eyebrow text-gold-soft" data-reveal>{d.eyebrow}</p>
        <h2 className="font-display display-xl mx-auto mt-5 max-w-5xl font-medium" data-reveal>{d.title}</h2>
        <p className="mx-auto mt-6 max-w-xl text-lg text-ivory/90" data-reveal>{d.lead}</p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4" data-reveal>
          <WebApp label={d.webLabel} open={d.webOpen} href={d.webHref} />
          <Store label={d.playLabel} soon={d.soon} />
          <Store label={d.storeLabel} soon={d.soon} />
        </div>
        <p className="mx-auto mt-6 max-w-lg text-[13px] text-ivory/90" data-reveal>{d.note}</p>
      </div>

      <div className="relative mx-auto mt-16 flex max-w-[1100px] items-end justify-center gap-3 px-5 pb-24 md:gap-8 md:pb-32">
        <div className="w-[27%] translate-y-10 md:translate-y-16" data-reveal data-delay="0.1"><Phone label="Yatra Passport screen"><AppScreen id="passport" /></Phone></div>
        <div className="w-[34%]" data-reveal><Phone label="Mera Brij Home screen"><Shot src={HOME_SHOT} /></Phone></div>
        <div className="w-[27%] translate-y-10 md:translate-y-16" data-reveal data-delay="0.2"><Phone label="Brij Shravan screen"><AppScreen id="shravan" /></Phone></div>
      </div>
    </section>
  );
}
