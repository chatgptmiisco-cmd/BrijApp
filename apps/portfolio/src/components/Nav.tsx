'use client';
import { useEffect, useState } from 'react';
import type { Content, Locale } from '@/lib/content';
import { Magnetic } from './Magnetic';

export function Nav({ c, locale }: { c: Content; locale: Locale }) {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);
  const links: [string, string][] = [
    ['#top', c.nav.home], ['#explore', c.nav.explore], ['#features', c.nav.features], ['#vision', c.nav.vision],
  ];
  const dark = !solid && !open;
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background,box-shadow,backdrop-filter,color] duration-500 ${
        solid ? 'bg-ivory/92 text-ink shadow-[0_1px_0_rgba(69,31,40,.1)] backdrop-blur-md' : 'text-ivory'
      } ${open ? 'bg-maroon-deep text-ivory' : ''}`}
    >
      <nav aria-label="Main" className="mx-auto flex h-[72px] max-w-[1400px] items-center justify-between px-5 md:px-10">
        <a href="#top" className="flex items-center gap-3" aria-label="Mera Brij">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/app-icon.png" alt="" width={38} height={38} className="h-[38px] w-[38px] rounded-xl" />
          <span className="font-display whitespace-nowrap text-[24px] font-semibold leading-none tracking-tight md:text-[26px]">{locale === 'hi' ? 'मेरा ब्रज' : 'Mera Brij'}</span>
        </a>
        <ul className="hidden items-center gap-9 text-[14px] font-semibold lg:flex">
          {links.map(([h, l]) => (
            <li key={h}><a href={h} className="relative py-2 after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 hover:after:scale-x-100">{l}</a></li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          <a href={c.nav.otherHref} hrefLang={locale === 'en' ? 'hi' : 'en'} lang={locale === 'en' ? 'hi' : 'en'} aria-label={c.nav.language} className={`rounded-full border px-4 py-2 text-[13px] font-bold ${dark ? 'border-ivory/40' : 'border-current/30'}`}>{c.nav.other}</a>
          <span className="hidden lg:block"><Magnetic href="#download" strength={0.25} className={`!min-h-[44px] !px-6 text-[13px] ${dark ? 'bg-ivory text-maroon' : 'bg-brand text-ivory'}`}>{c.nav.download}</Magnetic></span>
          <button type="button" aria-label={open ? c.nav.close : c.nav.menu} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="grid h-11 w-11 place-items-center rounded-full border border-current/30 lg:hidden">
            <span className="relative block h-3 w-5">
              <span className={`absolute left-0 h-[1.5px] w-full bg-current transition-all duration-300 ${open ? 'top-1/2 rotate-45' : 'top-0'}`} />
              <span className={`absolute left-0 h-[1.5px] w-full bg-current transition-all duration-300 ${open ? 'top-1/2 -rotate-45' : 'bottom-0'}`} />
            </span>
          </button>
        </div>
      </nav>
      <div className={`overflow-hidden transition-[max-height] duration-500 lg:hidden ${open ? 'max-h-[80vh]' : 'max-h-0'}`}>
        <ul className="flex flex-col gap-1 px-5 pb-8 pt-2">
          {[...links, ['#download', c.nav.download] as [string, string]].map(([h, l]) => (
            <li key={h}><a href={h} onClick={() => setOpen(false)} className="font-display block border-b border-ivory/15 py-4 text-3xl">{l}</a></li>
          ))}
        </ul>
      </div>
    </header>
  );
}
