import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/lib/legal';

export const metadata: Metadata = { title: `${legal.hi['child-safety'].title} — मेरा ब्रज`, alternates: { canonical: '/hi/child-safety/', languages: { en: '/child-safety/', hi: '/hi/child-safety/' } } };

export default function Page() {
  return <LegalPage locale="hi" slug="child-safety" />;
}
