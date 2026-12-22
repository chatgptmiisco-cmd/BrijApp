import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/lib/legal';

export const metadata: Metadata = { title: `${legal.en['child-safety'].title} — Mera Brij`, alternates: { canonical: '/child-safety/', languages: { en: '/child-safety/', hi: '/hi/child-safety/' } } };

export default function Page() {
  return <LegalPage locale="en" slug="child-safety" />;
}
