import type { Metadata } from 'next';
import { CreditsPage } from '@/components/CreditsPage';

export const metadata: Metadata = { title: 'फ़ोटो श्रेय — मेरा ब्रज', alternates: { canonical: '/hi/credits/', languages: { en: '/credits/', hi: '/hi/credits/' } } };

export default function Page() {
  return <CreditsPage locale="hi" />;
}
