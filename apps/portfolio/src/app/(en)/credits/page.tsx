import type { Metadata } from 'next';
import { CreditsPage } from '@/components/CreditsPage';

export const metadata: Metadata = { title: 'Photo credits — Mera Brij', alternates: { canonical: '/credits/', languages: { en: '/credits/', hi: '/hi/credits/' } } };

export default function Page() {
  return <CreditsPage locale="en" />;
}
