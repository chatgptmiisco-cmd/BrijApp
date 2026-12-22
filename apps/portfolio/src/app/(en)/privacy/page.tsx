import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/lib/legal';

export const metadata: Metadata = { title: `${legal.en['privacy'].title} — Mera Brij`, alternates: { canonical: '/privacy/', languages: { en: '/privacy/', hi: '/hi/privacy/' } } };

export default function Page() {
  return <LegalPage locale="en" slug="privacy" />;
}
