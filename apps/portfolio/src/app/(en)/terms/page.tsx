import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/lib/legal';

export const metadata: Metadata = { title: `${legal.en['terms'].title} — Mera Brij`, alternates: { canonical: '/terms/', languages: { en: '/terms/', hi: '/hi/terms/' } } };

export default function Page() {
  return <LegalPage locale="en" slug="terms" />;
}
