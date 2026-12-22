/**
 * Original Brij-inspired vector illustrations, written as pure functions that return SVG strings.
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
// Home hero scene: a Brij dawn (designed for the brand gradient; light strokes, transparent)
// ---------------------------------------------------------------------------------------------

export function heroSceneSvg(p: ArtPalette): string {
  const lotusBud = (x: number, y: number, s: number): string =>
    `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M0 0 C-9 -6 -10 -17 0 -26 C10 -17 9 -6 0 0 Z" fill="${p.light}" fill-opacity="0.92"/>
      <path d="M0 0 C-17 -2 -22 -12 -20 -19 C-12 -17 -4 -10 0 0 Z" fill="${p.light}" fill-opacity="0.66"/>
      <path d="M0 0 C17 -2 22 -12 20 -19 C12 -17 4 -10 0 0 Z" fill="${p.light}" fill-opacity="0.66"/>
      <circle cx="0" cy="-3" r="2.4" fill="${p.gold}"/>
    </g>`;
  const star = (x: number, y: number, r: number): string =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${p.gold}" fill-opacity="0.85"/>`;
  const bird = (x: number, y: number, s: number): string =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0 q5 -6 10 0 q5 -6 10 0" stroke="${p.ink}" stroke-opacity="0.6" stroke-width="1.8" stroke-linecap="round"/>`;
  // a small temple spire (shikhara) silhouette
  const spire = (x: number, y: number, s: number, o: number): string =>
    `<g transform="translate(${x} ${y}) scale(${s})" fill="${p.ink}" fill-opacity="${o}">
      <path d="M-9 0 V-14 Q-9 -22 0 -30 Q9 -22 9 -14 V0 Z"/>
      <rect x="-1" y="-40" width="2" height="12" rx="1"/><circle cx="0" cy="-41" r="2.6" fill="${p.gold}"/>
    </g>`;
  // a floating diya: flame, bowl and a soft glow on the water
  const diya = (x: number, y: number, s: number): string =>
    `<g transform="translate(${x} ${y}) scale(${s})">
      <ellipse cx="0" cy="3" rx="9" ry="3" fill="${p.gold}" fill-opacity="0.28"/>
      <path d="M-6 0 Q0 7 6 0 Z" fill="${p.light}" fill-opacity="0.9"/>
      <path d="M0 -1 C-3 -5 -1 -9 0 -11 C1 -9 3 -5 0 -1 Z" fill="${p.gold}"/>
    </g>`;
  return svg(
    '0 0 300 170',
    `<defs>
       <linearGradient id="fadeX" x1="0" y1="0" x2="1" y2="0">
         <stop offset="0" stop-color="#fff" stop-opacity="0"/>
         <stop offset="0.3" stop-color="#fff" stop-opacity="1"/>
       </linearGradient>
       <mask id="fade"><rect width="300" height="170" fill="url(#fadeX)"/></mask>
     </defs>
     <g mask="url(#fade)">
     ${star(120, 18, 1.6)}${star(168, 10, 1.2)}${star(214, 26, 1.6)}${star(98, 42, 1.1)}${star(274, 36, 1.3)}${star(142, 34, 1)}
     ${bird(112, 58, 0.9)}${bird(136, 44, 0.7)}${bird(246, 52, 0.8)}
     <circle cx="196" cy="86" r="62" fill="${p.gold}" fill-opacity="0.1"/>
     <circle cx="196" cy="86" r="42" fill="${p.gold}" fill-opacity="0.2"/>
     <circle cx="196" cy="86" r="26" fill="${p.gold}" fill-opacity="0.92"/>
     <path d="M0 122 C34 100 72 106 104 116 C142 94 188 92 224 110 C256 98 284 102 300 112 V170 H0 Z" fill="${p.ink}" fill-opacity="0.12"/>
     ${spire(104, 112, 0.9, 0.2)}${spire(128, 108, 0.7, 0.18)}${spire(262, 112, 0.8, 0.2)}
     <path d="M0 136 C46 114 92 122 132 134 C170 106 226 100 268 126 C282 120 292 122 300 126 V170 H0 Z" fill="${p.ink}" fill-opacity="0.2"/>
     <path d="M-6 170 V148 C34 132 72 136 98 146 C112 106 150 78 196 74 C242 78 280 106 292 146 C300 144 304 145 308 148 V170 Z" fill="${p.ink}" fill-opacity="0.3"/>
     <path d="M178 84 V72 Q178 62 187 56 Q196 62 196 72 V84 Z" fill="${p.ink}" fill-opacity="0.5"/>
     <path d="M187 56 V46" stroke="${p.ink}" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>
     <circle cx="187" cy="43" r="3" fill="${p.gold}"/>
     <ellipse cx="170" cy="150" rx="120" ry="9" fill="${p.light}" fill-opacity="0.1"/>
     <path d="M-6 156 C40 148 70 162 112 154 C160 146 196 162 246 154 C270 150 288 154 308 152 V170 H-6 Z" fill="${p.gold}" fill-opacity="0.2"/>
     <path d="M20 162 C60 156 90 166 130 160 C170 154 210 166 260 160" stroke="${p.gold}" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round"/>
     <g>
       <rect x="30" y="98" width="5" height="46" rx="2" fill="${p.ink}" fill-opacity="0.45"/>
       <circle cx="32" cy="90" r="17" fill="${p.ink}" fill-opacity="0.4"/>
       <circle cx="19" cy="99" r="11" fill="${p.ink}" fill-opacity="0.4"/>
       <circle cx="46" cy="100" r="12" fill="${p.ink}" fill-opacity="0.4"/>
       <circle cx="28" cy="86" r="2" fill="${p.gold}"/><circle cx="40" cy="94" r="2" fill="${p.gold}"/><circle cx="20" cy="98" r="1.7" fill="${p.gold}"/>
     </g>
     ${diya(112, 158, 0.9)}${diya(176, 163, 0.8)}${diya(226, 160, 0.7)}
     ${lotusBud(150, 162, 0.9)}${lotusBud(240, 165, 0.75)}${lotusBud(276, 161, 0.55)}
     <g transform="translate(204 2) scale(0.092)">${featherInner({ ...p, gold: '#E6CB8A' }, { rotate: -10 })}</g>
     </g>`,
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


// ---------------------------------------------------------------------------------------------
// Soft illustrated scenes for the Home tiles (natural colours, the same in every theme). Their left
// edge fades to transparent so they melt into any tile colour.
// ---------------------------------------------------------------------------------------------

function fadeLeft(id: string, from: number, to: number): string {
  return (
    `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="${from}" stop-color="#000"/>` +
    `<stop offset="${to}" stop-color="#fff"/></linearGradient><mask id="${id}"><rect width="100%" height="100%" fill="url(#${id}g)"/></mask></defs>`
  );
}

function tree(cx: number, base: number, scale: number): string {
  const trunk = `<path d="M${f(cx - 3 * scale)} ${f(base)} C${f(cx - 2 * scale)} ${f(base - 14 * scale)} ${f(cx - 3 * scale)} ${f(base - 22 * scale)} ${f(cx - 6 * scale)} ${f(base - 30 * scale)} L${f(cx + 6 * scale)} ${f(base - 30 * scale)} C${f(cx + 3 * scale)} ${f(base - 22 * scale)} ${f(cx + 2 * scale)} ${f(base - 14 * scale)} ${f(cx + 3 * scale)} ${f(base)} Z" fill="#8A5F3E"/>`;
  const blob = (dx: number, dy: number, r: number, fill: string) =>
    `<circle cx="${f(cx + dx * scale)}" cy="${f(base - 36 * scale + dy * scale)}" r="${f(r * scale)}" fill="${fill}"/>`;
  return (
    trunk +
    blob(-12, 4, 13, '#5E9A4C') +
    blob(12, 4, 13, '#5E9A4C') +
    blob(0, -8, 16, '#6FAE58') +
    blob(-6, -12, 9, '#8CC46B') +
    blob(9, -4, 8, '#84BC64')
  );
}

/** A winding footpath between green hills with trees: the "My Brij Journey" tile scene. */
export function pathSceneSvg(): string {
  const body =
    fadeLeft('pf', 0.05, 0.42) +
    `<g mask="url(#pf)">` +
    `<path d="M40 180 C70 120 130 96 220 92 L220 180 Z" fill="#D5E4BF"/>` +
    `<path d="M60 180 C100 132 160 118 220 116 L220 180 Z" fill="#BCD79F"/>` +
    tree(172, 112, 0.95) +
    tree(112, 128, 0.6) +
    tree(205, 132, 0.5) +
    `<path d="M62 180 C84 168 136 164 128 150 C120 136 82 140 100 126 C112 117 142 120 146 112 L153 113 C150 124 124 124 118 131 C112 140 138 146 148 156 C158 168 150 176 150 180 Z" fill="#F4ECD8"/>` +
    `<path d="M62 180 C84 168 136 164 128 150 C120 136 82 140 100 126" stroke="#E4D6B6" stroke-width="1.6" fill="none"/>` +
    `<path d="M170 180 C176 170 182 168 190 170 C198 172 204 176 206 180 Z" fill="#A9CC87"/>` +
    `<g stroke="#8FB56E" stroke-width="1.6" stroke-linecap="round"><path d="M156 172 l-2 -7 M160 172 l1 -8 M164 172 l3 -6"/><path d="M196 160 l-2 -6 M200 160 l1 -7"/></g>` +
    `<circle cx="184" cy="176" r="2" fill="#E9A0B0"/><circle cx="192" cy="173" r="1.8" fill="#F2C86B"/><circle cx="176" cy="178" r="1.6" fill="#F2C86B"/>` +
    `</g>`;
  return svg('0 0 220 180', body);
}

/** A tulsi mala with a gold tassel over pale leaves: the "My Sankalp" tile scene. */
export function malaLeavesSvg(): string {
  const cx = 112;
  const cy = 72;
  const rx = 50;
  const ry = 58;
  const tilt = (-14 * Math.PI) / 180;
  const defs =
    `<defs><radialGradient id="bead" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#C98A58"/><stop offset="0.6" stop-color="#8F5A34"/><stop offset="1" stop-color="#5E3820"/></radialGradient>` +
    `<linearGradient id="tas" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EDB84A"/><stop offset="1" stop-color="#C98A1E"/></linearGradient></defs>`;
  const leaf = (x: number, y: number, rot: number, len: number, fill: string) =>
    `<path d="M0 0 C${f(len * 0.25)} ${f(-len * 0.28)} ${f(len * 0.75)} ${f(-len * 0.26)} ${f(len)} 0 C${f(len * 0.75)} ${f(len * 0.26)} ${f(len * 0.25)} ${f(len * 0.28)} 0 0 Z" fill="${fill}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
  const leaves =
    leaf(112, 178, -62, 104, '#C4D8AA') +
    leaf(128, 178, -34, 96, '#B3CC95') +
    leaf(120, 178, -92, 84, '#D0E0B8') +
    leaf(100, 178, -118, 70, '#BBD2A0');
  let beads = '';
  const n = 24;
  for (let i = 0; i < n; i++) {
    // leave a gap near the bottom (angle ~90deg) for the tassel
    const a = ((-80 + (i / (n - 1)) * 340) * Math.PI) / 180 + Math.PI / 2 + 0.28;
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    const px = cx + x * Math.cos(tilt) - y * Math.sin(tilt);
    const py = cy + x * Math.sin(tilt) + y * Math.cos(tilt);
    beads += `<circle cx="${f(px)}" cy="${f(py)}" r="7.6" fill="url(#bead)"/><circle cx="${f(px - 2)}" cy="${f(py - 2.4)}" r="1.9" fill="#F3D2A8" opacity="0.7"/>`;
  }
  const tx = cx + 2;
  const ty = cy + ry - 4;
  const tassel =
    `<circle cx="${f(tx)}" cy="${f(ty + 10)}" r="5.2" fill="url(#tas)"/>` +
    `<path d="M${f(tx - 6)} ${f(ty + 14)} L${f(tx + 6)} ${f(ty + 14)} L${f(tx + 9)} ${f(ty + 40)} L${f(tx - 9)} ${f(ty + 40)} Z" fill="url(#tas)"/>` +
    `<g stroke="#B7791A" stroke-width="0.8" opacity="0.7"><path d="M${f(tx - 3)} ${f(ty + 18)} V${f(ty + 40)} M${f(tx)} ${f(ty + 18)} V${f(ty + 40)} M${f(tx + 3)} ${f(ty + 18)} V${f(ty + 40)}"/></g>`;
  return svg('0 0 200 180', defs + leaves + beads + tassel);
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
  /** Richer Brij dawn for the Home hero (sun, Govardhan, temple arch, Yamuna, lotuses, kadamba, feather). */
  heroScene: heroSceneSvg,
  brandMark: brandMarkSvg,
  /** Natural-colour tile scenes (ignore the palette). */
  pathScene: (_p: ArtPalette): string => pathSceneSvg(),
  malaLeaves: (_p: ArtPalette): string => malaLeavesSvg(),
} as const;
export type ArtName = keyof typeof ART;
