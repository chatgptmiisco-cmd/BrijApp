import { type ReactNode } from 'react';

/** Native builds have no browser shell: the stack renders directly. The web version is `WebShell.web.tsx`. */
export function WebShell({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
