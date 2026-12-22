import type { Locale } from '@/lib/content';
import { CONTACT_EMAIL, SLUGS, UPDATED, hrefFor, legal, ui, type Slug } from '@/lib/legal';

export function LegalShell({ locale, slug, children }: { locale: Locale; slug: Slug | 'credits'; children: React.ReactNode }) {
  const t = ui[locale];
  const home = locale === 'hi' ? '/hi/' : '/';
  const otherHref = locale === 'hi' ? `/${slug}/` : `/hi/${slug}/`;
  const name = locale === 'hi' ? 'मेरा ब्रज' : 'Mera Brij';
  return (
    <>
      <a href="#main" className="skip-link">{t.skip}</a>
      <header className="bg-maroon-deep text-ivory">
        <nav aria-label="Main" className="mx-auto flex h-[72px] max-w-[1100px] items-center justify-between px-5 md:px-10">
          <a href={home} className="flex items-center gap-3" aria-label={`${name} — ${t.home}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/app-icon.png" alt="" width={38} height={38} className="h-[38px] w-[38px] rounded-xl" />
            <span className="font-display whitespace-nowrap text-[24px] font-semibold leading-none">{name}</span>
          </a>
          <a href={otherHref} lang={locale === 'en' ? 'hi' : 'en'} className="text-[14px] font-semibold hover:text-gold-soft">{t.other}</a>
        </nav>
      </header>
      <main id="main" className="bg-ivory text-ink">
        {children}
      </main>
      <footer className="bg-maroon-deep px-5 py-10 text-ivory md:px-10">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <ul className="flex flex-wrap gap-x-7 gap-y-3 text-[15px]">
            {SLUGS.map((s) => (
              <li key={s}><a href={hrefFor(locale, s)} aria-current={s === slug ? 'page' : undefined} className={s === slug ? 'text-gold-soft' : 'hover:text-gold-soft'}>{legal[locale][s].nav}</a></li>
            ))}
            <li><a href={locale === 'hi' ? '/hi/credits/' : '/credits/'} aria-current={slug === 'credits' ? 'page' : undefined} className={slug === 'credits' ? 'text-gold-soft' : 'hover:text-gold-soft'}>{t.credits}</a></li>
          </ul>
          <p className="text-[13px] text-ivory/65">{t.rights}</p>
        </div>
      </footer>
    </>
  );
}

export function LegalPage({ locale, slug }: { locale: Locale; slug: Slug }) {
  const d = legal[locale][slug];
  const t = ui[locale];
  return (
    <LegalShell locale={locale} slug={slug}>
        <article className="mx-auto max-w-[760px] px-5 py-14 md:px-10 md:py-20">
          <p className="eyebrow text-[#7f6026]">{t.legal}</p>
          <h1 className="font-display mt-3 text-[44px] font-semibold leading-[1.05] md:text-[60px]">{d.title}</h1>
          <p className="mt-5 text-[13px] text-ink-soft">{t.updated}: {UPDATED[locale]}</p>
          <p className="mt-8 text-[19px] leading-relaxed text-ink-soft">{d.lead}</p>
          {d.sections.map((s) => (
            <section key={s.h} className="mt-12">
              <h2 className="font-display text-[28px] font-semibold leading-tight">{s.h}</h2>
              {s.p?.map((p) => <p key={p} className="mt-4 text-[17px] leading-relaxed">{p}</p>)}
              {s.ul && (
                <ul className="mt-4 list-disc space-y-2.5 pl-6 text-[17px] leading-relaxed marker:text-[#7f6026]">
                  {s.ul.map((li) => <li key={li}>{li}</li>)}
                </ul>
              )}
            </section>
          ))}
          <section className="mt-14 rounded-2xl border border-ink/15 bg-white/60 p-6">
            <h2 className="font-display text-[28px] font-semibold">{t.contact}</h2>
            {CONTACT_EMAIL
              ? <p className="mt-3 text-[17px]"><a className="font-semibold underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
              : <p className="mt-3 text-[17px] text-ink-soft">{t.pending}</p>}
          </section>
        </article>
    </LegalShell>
  );
}
