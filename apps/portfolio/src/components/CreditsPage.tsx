import type { Locale } from '@/lib/content';
import { CREDITS } from '@/lib/credits.generated';
import { LegalShell } from './LegalPage';

const T = {
  en: { title: 'Photo and artwork credits', lead: 'Every photograph on this site was made by someone else and is used under an open licence. Every painting is a historic work in the public domain or released to it. Thank you to the photographers and the museums.', photos: 'Photographs', art: 'Paintings', by: 'by', from: 'Source', note: 'Photographs are shown cropped and with a light, shared colour grade. Licences: CC BY and CC BY-SA ask for credit, shown here. Paintings carry no restriction. Adapted copies (cropped, colour-graded, resized) are shared under the same licence as the original. The grazing cow is a general photograph, not taken in Braj.', size: 'Original' },
  hi: { title: 'फ़ोटो और कलाकृति का श्रेय', lead: 'इस साइट की हर तस्वीर किसी और ने खींची है और खुले लाइसेंस के अंतर्गत उपयोग की गई है। हर चित्र एक ऐतिहासिक कृति है, जो सार्वजनिक डोमेन में है या उसे दी गई है। फ़ोटोग्राफ़रों और संग्रहालयों का आभार।', photos: 'फ़ोटो', art: 'चित्र', by: 'द्वारा', from: 'स्रोत', note: 'फ़ोटो काट-छाँटकर और हल्के, साझा रंग-संयोजन के साथ दिखाई गई हैं। CC BY और CC BY-SA लाइसेंस श्रेय माँगते हैं, जो यहाँ दिया गया है। चित्रों पर कोई प्रतिबंध नहीं है। रूपांतरित प्रतियाँ (कटी हुई, रंग-संयोजित, छोटी की गई) मूल के समान लाइसेंस पर साझा की गई हैं। चरती गाय की तस्वीर सामान्य है, ब्रज में नहीं ली गई।', size: 'मूल आकार' },
} as const;

export function CreditsPage({ locale }: { locale: Locale }) {
  const t = T[locale];
  const group = (kind: 'photo' | 'art', head: string) => (
    <section className="mt-12">
      <h2 className="font-display text-[28px] font-semibold">{head}</h2>
      <ul className="mt-5 divide-y divide-ink/10">
        {CREDITS.filter((c) => c.kind === kind).map((c) => (
          <li key={c.id} className="py-4 text-[15px] leading-relaxed">
            <p className="font-semibold">{c.title}</p>
            <p className="text-ink-soft">{t.by} {c.author} · {c.licenseUrl ? <a className="underline underline-offset-2" href={c.licenseUrl}>{c.license}</a> : c.license} · {t.size} {c.original} · <a className="underline underline-offset-2" href={c.url}>{t.from}</a></p>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <LegalShell locale={locale} slug="credits">
      <article className="mx-auto max-w-[760px] px-5 py-14 md:px-10 md:py-20">
        <h1 className="font-display text-[44px] font-semibold leading-[1.05] md:text-[60px]">{t.title}</h1>
        <p className="mt-8 text-[19px] leading-relaxed text-ink-soft">{t.lead}</p>
        {group('photo', t.photos)}
        {group('art', t.art)}
        <p className="mt-12 text-[14px] text-ink-soft">{t.note}</p>
      </article>
    </LegalShell>
  );
}
