import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/lib/legal';

export const metadata: Metadata = { title: `${legal.hi['privacy'].title} — मेरा ब्रज`, alternates: { canonical: '/hi/privacy/', languages: { en: '/privacy/', hi: '/hi/privacy/' } } };

export default function Page() {
  return <LegalPage locale="hi" slug="privacy" />;
}
