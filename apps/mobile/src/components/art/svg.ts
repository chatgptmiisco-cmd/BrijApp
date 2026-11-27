/**
 * Original Braj-inspired vector illustrations, written as pure functions that return SVG strings.
 * They are drawn from simple geometric primitives (no traced or copied artwork) and take a palette,
 * so every theme gets its own colouring. Rendered in the app with react-native-svg's `SvgXml`; being
 * plain strings they can also be rendered in Node for review.
 *
 * Motifs: peacock feather (mor pankh), lotus, temple arch, bamboo flute, tulsi sprig, Govardhan hills.
 * Used selectively, never as wallpaper (docs/DEVELOPMENT_PROGRESS.md, UI refactor).
 */

export interface ArtPalette {
  /** Main line / silhouette colour (usually the theme's text colour). */
  ink: string;
  /** Strong brand colour (theme primary). */
  primary: string;
  /** Decorative accent (theme accent). */
  accent: string;
  /** Light surface tone (theme card / background). */
  light: string;
  /** Warm gold used for fine detail. */
  gold: string;
}

/** Peacock colours are natural and the same in every theme. */
const TEAL = '#1F7A75';
const TEAL_DEEP = '#0E4A52';
const PEACOCK_GREEN = '#165C5C';

const f = (n: number): string => (Math.round(n * 10) / 10).toString();

function svg(viewBox: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none">${body}</svg>`;
}

// ---------------------------------------------------------------------------------------------
// Peacock feather
// ---------------------------------------------------------------------------------------------

const F_TOP = 70;
const F_BOT = 930;
const F_EYE_Y = 360;

const fx = (y: number): number => {
  const t = (y - F_TOP) / (F_BOT - F_TOP);
  return 500 + 34 * Math.sin(t * Math.PI * 1.15) - 12 * t;
};

const fHalfWidth = (y: number): number => {
  if (y < F_TOP || y > F_BOT) return 0;
  const t = (y - F_TOP) / (F_BOT - F_TOP);
  const peak = 0.36;
  const w =
    t < peak
      ? Math.sin((t / peak) * (Math.PI / 2)) ** 0.85
      : Math.cos(((t - peak) / (1 - peak)) * (Math.PI / 2)) ** 1.6;
  return 215 * w;
};

export interface FeatherOptions {
  /** Degrees; the default gentle lean reads as a drawn feather rather than a leaf. */
  rotate?: number;
  barbs?: number;
  /** Draw only the silhouette (for tinted one-colour use). */
  mono?: string;
}

export function featherSvg(p: ArtPalette, o: FeatherOptions = {}): string {
  const rotate = o.rotate ?? -12;
  const barbCount = o.barbs ?? 30;
  const mono = o.mono;
  const body = mono ?? PEACOCK_GREEN;
  const barbA = mono ?? p.gold;
  const barbB = mono ?? '#F2E1B0';

  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const y = F_TOP + (i * (F_BOT - F_TOP)) / 120;
    left.push(`${f(fx(y) - fHalfWidth(y))} ${f(y)}`);
    right.push(`${f(fx(y) + fHalfWidth(y))} ${f(y)}`);
  }
  const outline = `M${left.join(' L')} L${right.reverse().join(' L')} Z`;

  const angle = (40 * Math.PI) / 180;
  const barbs: string[] = [];
  for (let i = 0; i < barbCount; i++) {
    const y0 = F_TOP + 70 + (i * (F_BOT - F_TOP - 110)) / barbCount;
    for (const side of [-1, 1]) {
      const x0 = fx(y0);
      let ex = x0;
      let ey = y0;
      for (let t = 3; t < 700; t += 3) {
        const x = x0 + side * t * Math.cos(angle);
        const y = y0 - t * Math.sin(angle);
        if (y < F_TOP || Math.abs(x - fx(y)) >= fHalfWidth(y)) break;
        ex = x;
        ey = y;
      }
      const colour = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? barbA : barbB;
      barbs.push(
        `<path d="M${f(x0)} ${f(y0)} L${f(ex)} ${f(ey)}" stroke="${colour}" stroke-width="7" stroke-linecap="round"/>`,
      );
    }
  }

  const stem: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const y = F_TOP + 20 + (i * (F_BOT + 40 - F_TOP - 20)) / 60;
    stem.push(`${f(fx(y))} ${f(y)}`);
  }

  const cx = fx(F_EYE_Y);
  const eye = mono
    ? `<ellipse cx="${f(cx)}" cy="${F_EYE_Y}" rx="128" ry="164" fill="${mono}"/>
       <ellipse cx="${f(cx)}" cy="${F_EYE_Y}" rx="86" ry="116" fill="none" stroke="${mono}" stroke-width="0"/>`
    : `<ellipse cx="${f(cx)}" cy="${F_EYE_Y}" rx="128" ry="164" fill="${p.gold}"/>
       <ellipse cx="${f(cx)}" cy="${F_EYE_Y}" rx="108" ry="142" fill="${TEAL_DEEP}"/>
       <ellipse cx="${f(cx)}" cy="${F_EYE_Y}" rx="86" ry="116" fill="${TEAL}"/>
       <ellipse cx="${f(cx)}" cy="${F_EYE_Y + 6}" rx="56" ry="80" fill="#8D303D"/>
       <ellipse cx="${f(cx)}" cy="${F_EYE_Y - 14}" rx="20" ry="30" fill="#F2E1B0"/>`;

  return svg(
    '0 0 1000 1000',
    `<g transform="rotate(${rotate} 500 550)">
      <path d="${outline}" fill="${body}"/>
      ${barbs.join('')}
      <path d="M${stem.join(' L')}" stroke="${mono ?? p.gold}" stroke-width="13" stroke-linecap="round"/>
      ${eye}
    </g>`,
  );
}

// ---------------------------------------------------------------------------------------------
// Lotus
// ---------------------------------------------------------------------------------------------

export function lotusSvg(p: ArtPalette): string {
  const petal = (angle: number, scale: number, fill: string, opacity: number): string =>
    `<path transform="rotate(${angle} 100 164) translate(100 164) scale(${scale}) translate(-100 -164)"
      d="M100 164 C66 134 62 84 100 38 C138 84 134 134 100 164 Z"
      fill="${fill}" fill-opacity="${opacity}" stroke="${p.ink}" stroke-opacity="0.35" stroke-width="1.6" stroke-linejoin="round"/>`;
  const rim = (angle: number, scale: number): string =>
    `<path transform="rotate(${angle} 100 164) translate(100 164) scale(${scale}) translate(-100 -164)"
      d="M100 150 C100 120 100 90 100 58" stroke="${p.primary}" stroke-opacity="0.45" stroke-width="1.6" stroke-linecap="round"/>`;
  return svg(
    '0 0 200 200',
    `<ellipse cx="100" cy="176" rx="74" ry="9" fill="${p.primary}" fill-opacity="0.12"/>
     <path d="M30 168 C56 150 84 170 100 168 C116 170 144 150 170 168" stroke="${p.accent}" stroke-width="3" stroke-linecap="round"/>
     ${petal(-62, 0.86, p.light, 0.9)}
     ${petal(62, 0.86, p.light, 0.9)}
     ${petal(-36, 0.96, p.primary, 0.32)}
     ${petal(36, 0.96, p.primary, 0.32)}
     ${petal(-14, 1.02, p.light, 0.96)}
     ${petal(14, 1.02, p.light, 0.96)}
     ${petal(0, 1.08, p.primary, 0.55)}
     ${rim(0, 1.08)}${rim(-36, 0.96)}${rim(36, 0.96)}
     <circle cx="100" cy="150" r="5" fill="${p.gold}"/>`,
  );
}

// ---------------------------------------------------------------------------------------------
// Temple arch (a cusped arch with a finial)
// ---------------------------------------------------------------------------------------------

export function templeArchSvg(p: ArtPalette): string {
  const arch = (inset: number, stroke: number, opacity: number): string => {
    const l = 44 + inset;
    const r = 156 - inset;
    const top = 38 + inset * 1.5;
    const springY = 112 + inset * 0.3;
    const mid = 100;
    // A pointed (lancet) arch: two smooth curves meeting at the apex.
    return `<path d="M${l} 184 V${springY} Q${l} ${top + 34} ${mid} ${top} Q${r} ${top + 34} ${r} ${springY} V184"
      stroke="${p.ink}" stroke-opacity="${opacity}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  return svg(
    '0 0 200 200',
    `<rect x="26" y="184" width="148" height="7" rx="3.5" fill="${p.ink}" fill-opacity="0.55"/>
     <path d="M72 184 V124 Q72 86 100 66 Q128 86 128 124 V184 Z" fill="${p.primary}" fill-opacity="0.14"/>
     ${arch(0, 4, 0.8)}
     ${arch(14, 3, 0.6)}
     ${arch(28, 2.4, 0.45)}
     <path d="M100 40 V22" stroke="${p.ink}" stroke-opacity="0.8" stroke-width="3.4" stroke-linecap="round"/>
     <circle cx="100" cy="17" r="5.5" fill="${p.gold}"/>
     <path d="M96 12 C97 6 103 6 104 12" stroke="${p.gold}" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="30" cy="150" r="3" fill="${p.gold}"/><circle cx="170" cy="150" r="3" fill="${p.gold}"/>`,
  );
}

// ---------------------------------------------------------------------------------------------
// Bamboo flute (bansuri) with a small feather tuft
// ---------------------------------------------------------------------------------------------

export function fluteSvg(p: ArtPalette): string {
  const holes = [86, 106, 126, 146, 166].map(
    (x) => `<circle cx="${x}" cy="100" r="4.6" fill="${p.ink}" fill-opacity="0.55"/>`,
  );
  const bands = [52, 192].map(
    (x) => `<rect x="${x}" y="88" width="6" height="24" rx="2" fill="${p.gold}"/>`,
  );
  return svg(
    '0 0 260 200',
    `<g transform="rotate(-24 130 100)">
      <rect x="34" y="88" width="196" height="24" rx="12" fill="${p.accent}"/>
      <rect x="34" y="88" width="196" height="9" rx="4.5" fill="${p.light}" fill-opacity="0.35"/>
      ${bands.join('')}
      <circle cx="68" cy="100" r="5.6" fill="${p.ink}" fill-opacity="0.7"/>
      ${holes.join('')}
      <path d="M232 100 C250 104 252 128 240 142" stroke="${p.primary}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="240" cy="146" r="5" fill="${p.primary}"/>
    </g>
    <g transform="translate(14 18) scale(0.12)">${featherInner(p)}</g>`,
  );
}

/** Feather without the outer svg wrapper, for composing into other scenes. */
function featherInner(p: ArtPalette, o: FeatherOptions = {}): string {
  const s = featherSvg(p, o);
  return s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
}

// ---------------------------------------------------------------------------------------------
// Tulsi sprig
// ---------------------------------------------------------------------------------------------

export function tulsiSvg(p: ArtPalette): string {
  const green = '#2E6B46';
  const leafLight = '#4C8A5E';
  const leaf = (x: number, y: number, angle: number, scale: number, fill: string): string =>
    `<path transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"
      d="M0 0 C-16 -10 -18 -34 0 -52 C18 -34 16 -10 0 0 Z" fill="${fill}" stroke="${p.ink}" stroke-opacity="0.25" stroke-width="1.2"/>
     <path transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" d="M0 -4 V-44" stroke="${p.light}" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round"/>`;
  const pairs: string[] = [];
  const ys = [170, 146, 122, 98, 74];
  ys.forEach((y, i) => {
    const s = 1.15 - i * 0.1;
    pairs.push(leaf(100, y, -58, s, i % 2 === 0 ? green : leafLight));
    pairs.push(leaf(100, y, 58, s, i % 2 === 0 ? leafLight : green));
  });
  return svg(
    '0 0 200 200',
    `<path d="M100 190 C98 150 102 110 100 56" stroke="${green}" stroke-width="4" stroke-linecap="round"/>
     ${pairs.join('')}
     <path d="M100 58 V28" stroke="${green}" stroke-width="3.4" stroke-linecap="round"/>
     <g fill="${p.primary}" fill-opacity="0.8">
       <circle cx="100" cy="24" r="4.6"/><circle cx="92" cy="34" r="3.6"/><circle cx="108" cy="34" r="3.6"/>
       <circle cx="92" cy="46" r="3.2"/><circle cx="108" cy="46" r="3.2"/>
     </g>
     <ellipse cx="100" cy="192" rx="34" ry="5" fill="${p.ink}" fill-opacity="0.12"/>`,
  );
}

// ---------------------------------------------------------------------------------------------
// Govardhan landscape (wide, transparent: sits over a gradient)
// ---------------------------------------------------------------------------------------------

export function hillsSvg(p: ArtPalette, o: { sun?: boolean; birds?: boolean } = {}): string {
  const sun = o.sun ?? true;
  const birds = o.birds ?? true;
  const tree = (x: number, y: number, s: number): string =>
    `<g transform="translate(${x} ${y}) scale(${s})">
      <rect x="-1.6" y="-4" width="3.2" height="12" rx="1.4" fill="${p.ink}" fill-opacity="0.55"/>
      <circle cx="0" cy="-12" r="9" fill="${p.ink}" fill-opacity="0.5"/>
      <circle cx="-7" cy="-7" r="6" fill="${p.ink}" fill-opacity="0.5"/>
      <circle cx="7" cy="-7" r="6" fill="${p.ink}" fill-opacity="0.5"/>
    </g>`;
  return svg(
    '0 0 360 160',
    `${
      sun
        ? `<circle cx="262" cy="52" r="34" fill="${p.gold}" fill-opacity="0.18"/>
           <circle cx="262" cy="52" r="22" fill="${p.gold}" fill-opacity="0.45"/>
           <circle cx="262" cy="52" r="14" fill="${p.gold}"/>`
        : ''
    }
     <path d="M0 112 C40 84 78 92 112 104 C150 80 196 78 230 98 C266 82 312 84 360 108 V160 H0 Z" fill="${p.ink}" fill-opacity="0.18"/>
     <path d="M0 128 C52 104 98 112 138 124 C176 96 232 90 276 116 C312 104 340 110 360 122 V160 H0 Z" fill="${p.ink}" fill-opacity="0.3"/>
     <path d="M-10 160 V138 C30 126 70 130 100 138 C112 96 150 62 200 58 C250 62 288 96 302 138 C326 132 346 134 372 142 V160 Z" fill="${p.ink}" fill-opacity="0.5"/>
     <path d="M172 76 V64 C172 58 178 56 180 52 C182 56 188 58 188 64 V76 Z" fill="${p.ink}" fill-opacity="0.62"/>
     <circle cx="180" cy="48" r="3" fill="${p.gold}"/>
     ${tree(52, 138, 0.9)}${tree(74, 142, 0.7)}${tree(318, 140, 0.85)}${tree(338, 144, 0.65)}
     ${
       birds
         ? `<path d="M90 34 q5 -6 10 0 q5 -6 10 0" stroke="${p.ink}" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>
     <path d="M130 22 q4 -5 8 0 q4 -5 8 0" stroke="${p.ink}" stroke-opacity="0.45" stroke-width="1.8" stroke-linecap="round"/>`
         : ''
     }`,
  );
}

// ---------------------------------------------------------------------------------------------
// Home hero scene: a Braj dawn (designed for the brand gradient; light strokes, transparent)
// ---------------------------------------------------------------------------------------------

export function heroSceneSvg(p: ArtPalette): string {
  const lotusBud = (x: number, y: number, s: number): string =>
    `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M0 0 C-9 -6 -10 -17 0 -26 C10 -17 9 -6 0 0 Z" fill="${p.light}" fill-opacity="0.9"/>
      <path d="M0 0 C-17 -2 -22 -12 -20 -19 C-12 -17 -4 -10 0 0 Z" fill="${p.light}" fill-opacity="0.65"/>
      <path d="M0 0 C17 -2 22 -12 20 -19 C12 -17 4 -10 0 0 Z" fill="${p.light}" fill-opacity="0.65"/>
      <circle cx="0" cy="-3" r="2.4" fill="${p.gold}"/>
    </g>`;
  const star = (x: number, y: number, r: number): string =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${p.gold}" fill-opacity="0.8"/>`;
  return svg(
    '0 0 300 170',
    `${star(120, 18, 1.6)}${star(168, 10, 1.2)}${star(210, 24, 1.6)}${star(96, 40, 1.1)}${star(272, 34, 1.3)}
     <circle cx="196" cy="84" r="58" fill="${p.gold}" fill-opacity="0.12"/>
     <circle cx="196" cy="84" r="40" fill="${p.gold}" fill-opacity="0.22"/>
     <circle cx="196" cy="84" r="25" fill="${p.gold}" fill-opacity="0.9"/>
     <path d="M0 120 C34 98 72 104 104 114 C142 92 188 90 224 108 C256 96 284 100 300 110 V170 H0 Z" fill="${p.ink}" fill-opacity="0.12"/>
     <path d="M0 134 C46 112 92 120 132 132 C170 104 226 98 268 124 C282 118 292 120 300 124 V170 H0 Z" fill="${p.ink}" fill-opacity="0.2"/>
     <path d="M-6 170 V146 C34 130 72 134 98 144 C112 104 150 76 196 72 C242 76 280 104 292 144 C300 142 304 143 308 146 V170 Z" fill="${p.ink}" fill-opacity="0.3"/>
     <path d="M178 82 V70 Q178 60 187 54 Q196 60 196 70 V82 Z" fill="${p.ink}" fill-opacity="0.5"/>
     <path d="M187 54 V44" stroke="${p.ink}" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>
     <circle cx="187" cy="41" r="3" fill="${p.gold}"/>
     <path d="M-6 154 C40 146 70 160 112 152 C160 144 196 160 246 152 C270 148 288 152 308 150 V170 H-6 Z" fill="${p.gold}" fill-opacity="0.18"/>
     <path d="M20 160 C60 154 90 164 130 158 C170 152 210 164 260 158" stroke="${p.gold}" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round"/>
     <path d="M40 166 C70 162 96 168 124 164" stroke="${p.ink}" stroke-opacity="0.3" stroke-width="1.2" stroke-linecap="round"/>
     <g>
       <rect x="30" y="96" width="5" height="46" rx="2" fill="${p.ink}" fill-opacity="0.45"/>
       <circle cx="32" cy="88" r="17" fill="${p.ink}" fill-opacity="0.4"/>
       <circle cx="19" cy="97" r="11" fill="${p.ink}" fill-opacity="0.4"/>
       <circle cx="46" cy="98" r="12" fill="${p.ink}" fill-opacity="0.4"/>
       <circle cx="28" cy="84" r="2" fill="${p.gold}" fill-opacity="0.9"/><circle cx="40" cy="92" r="2" fill="${p.gold}" fill-opacity="0.9"/><circle cx="20" cy="96" r="1.7" fill="${p.gold}" fill-opacity="0.9"/>
     </g>
     ${lotusBud(150, 160, 0.9)}${lotusBud(232, 163, 0.75)}${lotusBud(272, 160, 0.55)}
     <g transform="translate(204 2) scale(0.092)">${featherInner({ ...p, gold: '#E6CB8A' }, { rotate: -10 })}</g>`,
  );
}

// ---------------------------------------------------------------------------------------------
// Brand mark (small feather in a circle) for the application header
// ---------------------------------------------------------------------------------------------

export function brandMarkSvg(p: ArtPalette): string {
  return svg(
    '0 0 100 100',
    `<circle cx="50" cy="50" r="48" fill="${p.primary}"/>
     <g transform="translate(14 12) scale(0.072)">${featherInner(
       { ...p, gold: '#F2E1B0' },
       { rotate: -8, barbs: 14 },
     )}</g>`,
  );
}

export const ART = {
  feather: featherSvg,
  lotus: lotusSvg,
  templeArch: templeArchSvg,
  flute: fluteSvg,
  tulsi: tulsiSvg,
  hills: hillsSvg,
  /** Hills without the birds: for hero cards where text sits above the landscape. */
  heroHills: (p: ArtPalette): string => hillsSvg(p, { birds: false }),
  /** Richer Braj dawn for the Home hero (sun, Govardhan, temple arch, Yamuna, lotuses, kadamba, feather). */
  heroScene: heroSceneSvg,
  brandMark: brandMarkSvg,
} as const;
export type ArtName = keyof typeof ART;
