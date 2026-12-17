/** Hand-drawn SVG ornaments for backgrounds: lotus-petal mandala, lotus flower and a temple skyline. Decorative only. */
const petal = (r1: number, r2: number, w: number) => {
  const m = (r1 + r2) / 2;
  return `M0 -${r1} C ${w} -${m} ${w} -${m} 0 -${r2} C -${w} -${m} -${w} -${m} 0 -${r1}Z`;
};
const Ring = ({ n, r1, r2, w, offset = 0 }: { n: number; r1: number; r2: number; w: number; offset?: number }) => (
  <>{Array.from({ length: n }, (_, k) => <path key={k} transform={`rotate(${offset + (k * 360) / n})`} d={petal(r1, r2, w)} />)}</>
);

export function Mandala({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="-200 -200 400 400" fill="none" stroke="currentColor" strokeWidth=".9" className={className}>
      <circle r="197" strokeDasharray="1 5" />
      <Ring n={32} r1={168} r2={196} w={9} />
      <Ring n={24} r1={134} r2={170} w={15} offset={7.5} />
      <Ring n={16} r1={98} r2={136} w={20} />
      <Ring n={12} r1={62} r2={100} w={20} offset={15} />
      <Ring n={8} r1={28} r2={64} w={16} />
      <circle r="132" />
      <circle r="96" strokeDasharray="2 4" />
      <circle r="26" />
      <circle r="8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Lotus({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="-100 -100 200 200" fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeWidth="1.2" className={className}>
      <Ring n={8} r1={14} r2={92} w={22} offset={22.5} />
      <Ring n={8} r1={10} r2={70} w={18} />
      <Ring n={5} r1={6} r2={42} w={13} offset={36} />
      <circle r="9" fillOpacity=".5" />
    </svg>
  );
}

/** A row of shikhars, domes and chhatris along the bottom edge. */
export function Skyline({ className = '' }: { className?: string }) {
  const shikhar = (x: number, w: number, h: number) => `M${x} 120 V${120 - h * 0.45} Q${x + w * 0.1} ${120 - h * 0.8} ${x + w / 2} ${120 - h} Q${x + w * 0.9} ${120 - h * 0.8} ${x + w} ${120 - h * 0.45} V120Z`;
  const dome = (x: number, w: number, h: number) => `M${x} 120 V${120 - h * 0.5} A${w / 2} ${h * 0.5} 0 0 1 ${x + w} ${120 - h * 0.5} V120Z M${x + w / 2 - 1.5} ${120 - h} h3 v${h * 0.12} h-3Z`;
  return (
    <svg aria-hidden viewBox="0 0 1200 120" preserveAspectRatio="xMidYMax slice" fill="currentColor" className={className}>
      <path d="M0 120V108H1200V120Z" />
      <path d={shikhar(60, 70, 78)} /><path d={dome(150, 54, 60)} /><path d={shikhar(240, 90, 104)} /><path d={dome(350, 40, 46)} />
      <path d={dome(430, 80, 70)} /><path d={shikhar(540, 64, 92)} /><path d={dome(630, 50, 56)} /><path d={shikhar(710, 100, 112)} />
      <path d={dome(840, 60, 64)} /><path d={shikhar(930, 70, 84)} /><path d={dome(1020, 46, 52)} /><path d={shikhar(1090, 66, 96)} />
    </svg>
  );
}
