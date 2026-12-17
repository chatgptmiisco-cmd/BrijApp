import '@/app/globals.css';
import type { ReactNode } from 'react';
import { RootShell, metaFor } from '@/lib/page';

export const metadata = metaFor('hi');
export { viewport } from '@/lib/page';

export default function Layout({ children }: { children: ReactNode }) {
  return <RootShell locale="hi">{children}</RootShell>;
}
