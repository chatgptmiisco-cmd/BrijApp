import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { stagger } from '../ds/ui.tsx';
import type { MODULE_ART } from '../lib/themes.ts';
import { ModuleBanner } from './Brand.tsx';

export function PageHeader({ title, sub, actions, module }: { title: string; sub?: ReactNode; actions?: ReactNode; module?: keyof typeof MODULE_ART }) {
  if (module) return <ModuleBanner module={module} title={title} sub={sub} actions={actions} />;
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-xl font-semibold tracking-tight">{title}</h1>{sub ? <p className="mt-0.5 text-[13px] text-[var(--muted)]">{sub}</p> : null}</div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
export const Stagger = ({ children, className }: { children: ReactNode; className?: string }) => <motion.div variants={stagger} initial="hidden" animate="show" className={className}>{children}</motion.div>;
