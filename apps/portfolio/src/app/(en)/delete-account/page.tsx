import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/lib/legal';

export const metadata: Metadata = { title: `${legal.en['delete-account'].title} — Mera Brij`, alternates: { canonical: '/delete-account/', languages: { en: '/delete-account/', hi: '/hi/delete-account/' } } };

export default function Page() {
  return <LegalPage locale="en" slug="delete-account" />;
}
