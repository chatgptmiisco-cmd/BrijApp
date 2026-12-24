import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Segmented } from '../../ds/ui.tsx';
import { iconArt } from '../../lib/app-icons.ts';

type Look = 'ios' | 'round' | 'squircle';
const OTHER_APPS = ['Phone', 'Messages', 'Camera', 'Photos', 'Maps', 'Notes', 'Clock', 'Music'];

/**
 * A home-screen mock-up of one icon, for choosing only. It draws pictures in the browser; it never talks to the server,
 * so looking at an icon here cannot change any user's phone.
 */
export function PhoneMockup({ icon, name }: { icon: string | null; name: string }) {
  const [look, setLook] = useState<Look>('ios');
  const android = look !== 'ios';
  const radius = look === 'round' ? '50%' : look === 'squircle' ? '34%' : '22.4%';
  return (
    <div className="flex flex-col items-center gap-3">
      <Segmented label="Phone style" value={look} onChange={setLook} options={[{ value: 'ios', label: 'iPhone' }, { value: 'round', label: 'Android' }, { value: 'squircle', label: 'Squircle' }]} />
      <div className="relative w-[236px] rounded-[38px] border-[7px] border-ink-900 bg-ink-900 p-0 shadow-[0_24px_50px_-18px_rgba(20,10,40,0.55)] dark:border-ink-700" aria-label={`${android ? 'Android' : 'iPhone'} home screen preview of ${name}`} role="img">
        <div className="relative h-[430px] overflow-hidden rounded-[30px]" style={{ background: 'radial-gradient(120% 80% at 20% 10%, #5b2a63 0%, #2a1740 45%, #0f1733 100%)' }}>
          <div className="flex items-center justify-between px-5 pt-2.5 text-[10px] font-semibold text-white/90">
            <span>9:41</span>
            {android ? <span className="size-2 rounded-full bg-black/70 ring-1 ring-white/20" /> : <span className="h-3.5 w-16 rounded-full bg-black/80" />}
            <span aria-hidden>●●●</span>
          </div>
          <div className="mt-6 grid grid-cols-4 gap-x-2 gap-y-4 px-4">
            {OTHER_APPS.slice(0, 3).map((n) => <Placeholder key={n} label={n} radius={radius} />)}
            <Brij icon={icon} radius={radius} android={android} name={name} />
            {OTHER_APPS.slice(3, 8).map((n) => <Placeholder key={n} label={n} radius={radius} />)}
          </div>
          <div className="absolute inset-x-3 bottom-3 flex justify-around rounded-[26px] bg-white/15 p-2.5 backdrop-blur-md">
            {['Phone', 'Messages', 'Camera', 'Maps'].map((n) => <span key={n} className="size-[38px] bg-white/35" style={{ borderRadius: radius }} />)}
          </div>
        </div>
      </div>
      <p className="max-w-[236px] text-center text-[11px] leading-snug text-[var(--muted)]">Preview only. It does not change any user's phone; icons reach phones only through remote switching and schedules.</p>
    </div>
  );
}

const Placeholder = ({ label, radius }: { label: string; radius: string }) => (
  <div className="flex flex-col items-center gap-1">
    <span className="size-[44px] bg-white/22" style={{ borderRadius: radius }} />
    <span className="text-[9px] text-white/70">{label}</span>
  </div>
);

function Brij({ icon, radius, android, name }: { icon: string | null; radius: string; android: boolean; name: string }) {
  const key = icon ?? 'default';
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative size-[44px]">
        <span className="absolute -inset-1.5 animate-pulse bg-saffron-300/40 blur-md" style={{ borderRadius: radius }} aria-hidden />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={key} className="absolute inset-0 overflow-hidden shadow-lg ring-1 ring-white/30" style={{ borderRadius: radius }} initial={{ opacity: 0, scale: 0.7, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 1.15 }} transition={{ type: 'spring', stiffness: 360, damping: 24 }}>
            {/* An Android adaptive icon shows the middle ~87 % of the artwork inside its mask. */}
            <img src={iconArt(icon)} alt="" draggable={false} className="size-full object-cover" style={android ? { transform: 'scale(1.12)' } : undefined} />
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="text-[9px] font-medium text-white">{name}</span>
    </div>
  );
}
