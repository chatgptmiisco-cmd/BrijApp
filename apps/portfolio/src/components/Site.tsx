import { content, type Locale } from '@/lib/content';
import { Discover } from './Discover';
import { Download } from './Download';
import { Features } from './Features';
import { Footer } from './Footer';
import { Heritage } from './Heritage';
import { Hero } from './Hero';
import { Motion } from './Motion';
import { Nav } from './Nav';
import { Seva } from './Seva';
import { Shravan } from './Shravan';
import { Vision } from './Vision';

export function Site({ locale }: { locale: Locale }) {
  const c = content[locale];
  return (
    <>
      <a href="#main" className="skip-link">{locale === 'hi' ? 'मुख्य सामग्री पर जाएँ' : 'Skip to content'}</a>
      <Motion />
      <Nav c={c} locale={locale} />
      <main id="main">
        <Hero c={c} />
        <Discover c={c} />
        <Features c={c} />
        <Shravan c={c} />
        <Heritage c={c} />
        <Seva c={c} />
        <Vision c={c} />
        <Download c={c} />
      </main>
      <Footer c={c} locale={locale} />
    </>
  );
}
