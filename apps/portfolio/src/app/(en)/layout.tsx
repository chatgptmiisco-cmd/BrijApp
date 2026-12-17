import '@/app/globals.css';
import type { ReactNode } from 'react';
import { RootShell, metaFor } from '@/lib/page';

export const metadata = metaFor('en');
export { viewport } from '@/lib/page';

export default function Layout({ children }: { children: ReactNode }) {
  return <RootShell locale="en">{children}</RootShell>;
}
