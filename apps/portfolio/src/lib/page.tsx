import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { content, type Locale } from './content';
import { fontVars } from './fonts';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3100';

export function metaFor(locale: Locale): Metadata {
  const c = content[locale];
  return {
    metadataBase: new URL(SITE),
    title: c.meta.title,
    description: c.meta.description,
    applicationName: 'Mera Brij',
    alternates: { canonical: locale === 'en' ? '/' : '/hi/', languages: { en: '/', hi: '/hi/' } },
    openGraph: { type: 'website', title: c.meta.title, description: c.meta.description, locale: locale === 'en' ? 'en_IN' : 'hi_IN', siteName: 'Mera Brij', images: [{ url: '/og.jpg', width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: c.meta.title, description: c.meta.description, images: ['/og.jpg'] },
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
        { url: '/favicon-192.png', sizes: '192x192', type: 'image/png' },
      ],
      apple: '/apple-touch-icon.png',
    },
  };
}

export const viewport = { themeColor: '#2e1219' };

export function RootShell({ locale, children }: { locale: Locale; children: ReactNode }) {
  const c = content[locale];
  const ld = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Mera Brij', inLanguage: locale, description: c.meta.description };
  return (
    <html lang={locale} className={fontVars}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
        {children}
      </body>
    </html>
  );
}
