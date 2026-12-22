import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/lib/legal';

export const metadata: Metadata = { title: `${legal.hi['delete-account'].title} — मेरा ब्रज`, alternates: { canonical: '/hi/delete-account/', languages: { en: '/delete-account/', hi: '/hi/delete-account/' } } };

export default function Page() {
  return <LegalPage locale="hi" slug="delete-account" />;
}
