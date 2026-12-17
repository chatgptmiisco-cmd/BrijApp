'use client';
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * A phone: dark bezel, island and a screen that always shows the 390 x 844 design scaled to fit.
 * `width` is the outer width in CSS px (or any CSS length via `style`).
 */
export function Phone({ children, className = '', style, label }: { children: ReactNode; className?: string; style?: CSSProperties; label?: string }) {
  const screen = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = screen.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / 390);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative rounded-[13%/6%] bg-[#17110f] p-[2.6%] shadow-[0_40px_80px_-20px_rgba(20,8,10,.65),0_0_0_1.5px_#3a2e2a_inset] ${className}`}
      style={{ aspectRatio: '390 / 844', ...style }}
    >
      <div ref={screen} className="relative h-full w-full overflow-hidden rounded-[11.5%/5.3%] bg-[#FDF6EF]" aria-hidden="true">
        <div style={{ width: 390, height: 844, transform: `scale(${scale ?? 0})`, transformOrigin: 'top left', opacity: scale === null ? 0 : 1 }}>{children}</div>
        <span className="pointer-events-none absolute left-1/2 top-[1.6%] z-10 h-[2.6%] w-[28%] -translate-x-1/2 rounded-full bg-[#17110f]" />
      </div>
    </div>
  );
}

/** A real device screenshot inside the same screen box. */
export function Shot({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" draggable={false} style={{ width: 390, height: 844, objectFit: 'cover', objectPosition: 'top' }} />;
}
