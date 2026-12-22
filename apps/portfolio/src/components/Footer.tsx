import type { Content, Locale } from '@/lib/content';
import { SLUGS, hrefFor, legal } from '@/lib/legal';

export function Footer({ c, locale }: { c: Content; locale: Locale }) {
  const f = c.footer;
  const links: [string, string][] = [['#explore', c.nav.explore], ['#features', c.nav.features], ['#vision', c.nav.vision], ['#download', c.nav.download]];
  return (
    <footer className="relative bg-maroon-deep px-5 py-16 text-ivory md:px-10">
      <div className="mx-auto grid max-w-[1400px] gap-12 md:grid-cols-[1.3fr_1fr_1.3fr]">
        <div>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/app-icon.png" alt="" width={44} height={44} className="h-11 w-11 rounded-xl" />
            <span className="font-display text-3xl font-semibold">{locale === 'hi' ? 'मेरा ब्रज' : 'Mera Brij'}</span>
          </div>
          <p className="font-display mt-6 text-4xl italic text-gold-soft">{f.tagline}</p>
          <p className="mt-4 max-w-sm text-[15px] text-ivory/65">{f.credits}</p>
        </div>
        <nav aria-label={f.nav}>
          <p className="eyebrow text-ivory/50">{f.nav}</p>
          <ul className="mt-4 space-y-3">
            {links.map(([h, l]) => <li key={h}><a href={h} className="text-lg hover:text-gold-soft">{l}</a></li>)}
            <li><a href={c.nav.otherHref} lang={locale === 'en' ? 'hi' : 'en'} className="text-lg hover:text-gold-soft">{c.nav.other}</a></li>
          </ul>
        </nav>
        <div>
          <p className="eyebrow text-ivory/50">{f.privacyTitle}</p>
          <p className="mt-4 max-w-sm text-[15px] text-ivory/75">{f.privacyBody}</p>
        </div>
      </div>
      <ul className="mx-auto mt-12 flex max-w-[1400px] flex-wrap gap-x-7 gap-y-3 border-t border-ivory/15 pt-6 text-[14px] text-ivory/80">
        {SLUGS.map((s) => <li key={s}><a href={hrefFor(locale, s)} className="hover:text-gold-soft">{legal[locale][s].nav}</a></li>)}
        <li><a href={locale === 'hi' ? '/hi/credits/' : '/credits/'} className="hover:text-gold-soft">{locale === 'hi' ? 'फ़ोटो श्रेय' : 'Photo credits'}</a></li>
      </ul>
      <p className="mx-auto mt-6 max-w-[1400px] text-[13px] text-ivory/65">{f.copyright}</p>
    </footer>
  );
}
