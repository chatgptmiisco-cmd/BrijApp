import type { CSSProperties, ReactNode } from 'react';

/** Shared pieces for the recreated app screens. Design size is 390 x 844; the Phone component scales it. */
export const C = {
  bg: '#FDF6EF', card: '#FFFDFA', primary: '#8C1F30', heading: '#632128', text: '#30241F',
  sub: '#6B5A52', soft: '#F3E3E1', sand: '#EADCC2', line: '#EBE3DC', gold: '#E2BC6C',
};

const ICONS: Record<string, ReactNode> = {
  foot: (<><path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z" /><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z" /><path d="M16 17h4" /><path d="M4 13h4" /></>),
  heart: (<path d="M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762" />),
  head: <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />,
  stamp: (<><path d="M14 13V8.5C14 7 15 7 15 5a3 3 0 0 0-6 0c0 2 1 2 1 3.5V13" /><path d="M20 15.5a2.5 2.5 0 0 0-2.5-2.5h-11A2.5 2.5 0 0 0 4 15.5V17a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1z" /><path d="M5 22h14" /></>),
  flower: (<><path d="M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1" /><circle cx="12" cy="8" r="2" /><path d="M12 10v12" /><path d="M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5Z" /><path d="M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5Z" /></>),
  mic: (<><path d="M12 19v3" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><rect x="9" y="2" width="6" height="13" rx="3" /></>),
  users: (<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><path d="M16 3.128a4 4 0 0 1 0 7.744" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><circle cx="9" cy="7" r="4" /></>),
  user: (<><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>),
  home: (<><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>),
  compass: (<><circle cx="12" cy="12" r="10" /><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" /></>),
  pin: (<><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></>),
  search: (<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>),
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  play: <polygon points="6 3 20 12 6 21 6 3" />,
  pause: (<><rect x="14" y="4" width="4" height="16" rx="1" /><rect x="6" y="4" width="4" height="16" rx="1" /></>),
  gear: (<><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" /><circle cx="12" cy="12" r="3" /></>),
  clock: (<><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>),
};

export function Icon({ name, size = 22, color = C.primary, stroke = 2 }: { name: keyof typeof ICONS | string; size?: number; color?: string; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
      {ICONS[name]}
    </svg>
  );
}

export function Screen({ children, bg = C.bg, pad = true }: { children: ReactNode; bg?: string; pad?: boolean }) {
  return (
    <div className="font-app" style={{ width: 390, height: 844, background: bg, color: C.text, position: 'relative', overflow: 'hidden', paddingTop: 44 }}>
      <div style={{ padding: pad ? '0 20px' : 0, display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>
    </div>
  );
}

export function Header({ title, sub, back = true, right }: { title: string; sub?: string; back?: boolean; right?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0 4px' }}>
      {back ? (
        <span style={{ width: 44, height: 44, borderRadius: 22, background: C.sand, display: 'grid', placeItems: 'center', flex: 'none' }}>
          <Icon name="left" color={C.text} />
        </span>
      ) : null}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 24, lineHeight: 1.15, color: C.heading }}>{title}</div>
        {sub ? <div style={{ fontSize: 13, color: C.sub, fontFamily: 'var(--font-sans)' }}>{sub}</div> : null}
      </div>
      {right}
    </div>
  );
}

export function Disc({ icon, size = 44, bg = C.card, children }: { icon?: string; size?: number; bg?: string; children?: ReactNode }) {
  return (
    <span style={{ width: size, height: size, borderRadius: '50%', background: bg, display: 'grid', placeItems: 'center', flex: 'none' }}>
      {icon ? <Icon name={icon} size={size * 0.5} /> : children}
    </span>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ background: C.card, borderRadius: 24, boxShadow: '0 1px 3px rgba(48,36,31,.08)', padding: 16, position: 'relative', overflow: 'hidden', ...style }}>{children}</div>;
}

export function Title({ children, size = 17, color = C.heading }: { children: ReactNode; size?: number; color?: string }) {
  return <div style={{ fontWeight: 700, fontSize: size, lineHeight: 1.2, color }}>{children}</div>;
}
export function Sub({ children, size = 13 }: { children: ReactNode; size?: number }) {
  return <div style={{ fontSize: size, lineHeight: 1.35, color: C.sub }}>{children}</div>;
}

export function Img({ src, style }: { src: string; style?: CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/img/${src}.webp`} alt="" draggable={false} style={{ position: 'absolute', ...style }} />;
}

/** The five-tab bar from the app: two pills and the round Yatra button. */
export function TabBar({ active = 0 }: { active?: number }) {
  const Pill = ({ children }: { children: ReactNode }) => (
    <div style={{ display: 'flex', gap: 4, height: 58, padding: '0 6px', borderRadius: 29, background: '#FEFBF9', border: `1px solid ${C.line}`, boxShadow: '0 6px 12px rgba(48,37,32,.16)', alignItems: 'center' }}>{children}</div>
  );
  const Tab = ({ n, i }: { n: string; i: number }) => (
    <span style={{ width: 46, height: 46, borderRadius: 23, display: 'grid', placeItems: 'center', background: active === i ? '#F5DCD6' : 'transparent' }}>
      <Icon name={n} size={24} color={active === i ? C.primary : C.sub} stroke={active === i ? 2.2 : 1.9} />
    </span>
  );
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '8px 10px 14px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
      <Pill><Tab n="home" i={0} /><Tab n="compass" i={1} /></Pill>
      <span style={{ marginTop: -10, width: 56, height: 56, borderRadius: 28, border: '4px solid #FDF6EF', boxSizing: 'content-box', background: 'linear-gradient(135deg,#8C1F30,#6F212B)', display: 'grid', placeItems: 'center', boxShadow: '0 6px 11px rgba(140,31,48,.4)' }}>
        <Icon name="foot" size={27} color="#FDF6EF" stroke={2.2} />
      </span>
      <Pill><Tab n="users" i={3} /><Tab n="user" i={4} /></Pill>
    </div>
  );
}
