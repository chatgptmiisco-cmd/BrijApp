import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/lib/legal';

export const metadata: Metadata = { title: `${legal.hi['terms'].title} — मेरा ब्रज`, alternates: { canonical: '/hi/terms/', languages: { en: '/terms/', hi: '/hi/terms/' } } };

export default function Page() {
  return <LegalPage locale="hi" slug="terms" />;
}
