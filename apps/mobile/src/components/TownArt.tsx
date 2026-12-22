import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { ArtKind, ArtPalette, PlaceArt } from '@/core/presence/place-art';

/**
 * Painted-style landscape with a temple, pond, hill or gate, drawn in code (there are no photographs of
 * these places). It fills its box (cropped to fit) and is hidden from screen readers: it carries no
 * information. Used for towns and places of the Brij towns list.
 */
const PAL: Record<ArtPalette, Record<'s1' | 's2' | 'sun' | 'far' | 'gnd' | 'tree' | 'acc' | 'shade' | 'water', string>> = {
  dawn: { s1: '#FBE0CF', s2: '#F4AFA0', sun: '#FFF3DA', far: '#E2A196', gnd: '#C27F73', tree: '#93625A', acc: '#D98F7C', shade: '#7A2F2F', water: '#E9A9A0' },
  saffron: { s1: '#FCEBC0', s2: '#F3BC70', sun: '#FFF7DE', far: '#DFA45C', gnd: '#B47C3C', tree: '#86652B', acc: '#F6EEDF', shade: '#9A8468', water: '#F0C98B' },
  lotus: { s1: '#FADCE3', s2: '#E7A2BB', sun: '#FFF1F5', far: '#C788A5', gnd: '#9A5A7A', tree: '#74445F', acc: '#FCF3F5', shade: '#9B6A82', water: '#E8B4C8' },
  dusk: { s1: '#7A5388', s2: '#E09A92', sun: '#FFDDA6', far: '#5C3C6C', gnd: '#3E2A4D', tree: '#2D1F3E', acc: '#F4DDBE', shade: '#7A5A6A', water: '#B98CA8' },
  tulsi: { s1: '#E2EFCF', s2: '#9DC9A2', sun: '#FFFCE8', far: '#6EA283', gnd: '#3E7A5D', tree: '#2D5D47', acc: '#F5EFDD', shade: '#6E8A74', water: '#86BDB2' },
  river: { s1: '#D4E8F3', s2: '#98C1DA', sun: '#FFF9EA', far: '#7EA5C3', gnd: '#476E8D', tree: '#34556E', acc: '#F7F0E3', shade: '#7690A6', water: '#7DB2D4' },
};

const GOLD = '#E6C885';
const DARK = '#3A1420';
const STEP1 = '#EBDAC6';
const STEP2 = '#DCC7B0';

function motif(kind: ArtKind, p: (typeof PAL)[ArtPalette]): string {
  const a = p.acc;
  const b = p.shade;
  switch (kind) {
    case 'shikhara':
      return `<path d="M54 74 C55 60 62 52 66 44 C70 52 77 60 78 74Z" fill="${a}"/><path d="M122 74 C123 60 130 52 134 44 C138 52 145 60 146 74Z" fill="${a}"/>
<rect x="62" y="62" width="76" height="32" fill="${a}"/><rect x="100" y="62" width="38" height="32" fill="${b}" opacity=".28"/>
<path d="M78 62 C80 40 92 24 100 10 C108 24 120 40 122 62Z" fill="${a}"/><path d="M100 10 C108 24 120 40 122 62 L100 62Z" fill="${b}" opacity=".3"/>
<ellipse cx="100" cy="30" rx="8" ry="2.6" fill="${GOLD}"/><ellipse cx="100" cy="44" rx="11" ry="3" fill="${GOLD}"/><ellipse cx="100" cy="57" rx="13" ry="3" fill="${GOLD}"/>
<circle cx="100" cy="8" r="3.2" fill="${GOLD}"/><rect x="99.2" y="2" width="1.6" height="4" fill="${GOLD}"/>
<path d="M91 94 V80 Q100 68 109 80 V94Z" fill="${DARK}" opacity=".8"/><circle cx="100" cy="87" r="2.2" fill="#FFD27A"/>
<rect x="52" y="94" width="96" height="4" fill="${STEP1}"/><rect x="46" y="98" width="108" height="4" fill="${STEP2}"/>`;
    case 'dome': {
      const arches = [68, 92, 116].map((x) => `<path d="M${x} 96 V82 Q${x + 8} 72 ${x + 16} 82 V96Z" fill="${DARK}" opacity=".78"/>`).join('');
      return `<rect x="56" y="66" width="88" height="30" fill="${a}"/><rect x="100" y="66" width="44" height="30" fill="${b}" opacity=".25"/>
<path d="M60 66 A40 32 0 0 1 140 66Z" fill="${a}"/><path d="M100 34 A40 32 0 0 1 140 66 L100 66Z" fill="${b}" opacity=".28"/>
<circle cx="100" cy="32" r="3.4" fill="${GOLD}"/><rect x="99.2" y="26" width="1.6" height="5" fill="${GOLD}"/>
${arches}
<rect x="32" y="62" width="2.4" height="20" fill="${a}"/><rect x="45.6" y="62" width="2.4" height="20" fill="${a}"/><path d="M30 62 A10 8 0 0 1 50 62Z" fill="${a}"/><circle cx="40" cy="52" r="1.8" fill="${GOLD}"/>
<rect x="152" y="62" width="2.4" height="20" fill="${a}"/><rect x="165.6" y="62" width="2.4" height="20" fill="${a}"/><path d="M150 62 A10 8 0 0 1 170 62Z" fill="${a}"/><circle cx="160" cy="52" r="1.8" fill="${GOLD}"/>
<rect x="30" y="82" width="22" height="3" fill="${STEP2}"/><rect x="150" y="82" width="22" height="3" fill="${STEP2}"/>
<rect x="50" y="96" width="100" height="4" fill="${STEP1}"/><rect x="44" y="100" width="112" height="4" fill="${STEP2}"/>`;
    }
    case 'kund': {
      const lines = [1, 2, 3, 4, 5]
        .map((i) => `<line x1="${(50 + i * 2.4).toFixed(1)}" y1="${66 + i * 5}" x2="${(150 - i * 2.4).toFixed(1)}" y2="${66 + i * 5}" stroke="#CDB69B" stroke-width=".8"/>`)
        .join('');
      const petals = [-60, -30, 0, 30, 60]
        .map((r) => `<ellipse cx="100" cy="82" rx="3.2" ry="8" fill="#F4A9B8" transform="rotate(${r} 100 86)"/>`)
        .join('');
      return `<path d="M90 58 C91 50 96 45 100 36 C104 45 109 50 110 58Z" fill="${a}"/><rect x="88" y="58" width="24" height="8" fill="${a}"/><circle cx="100" cy="35" r="2.4" fill="${GOLD}"/>
<polygon points="30,98 170,98 150,64 50,64" fill="${STEP1}"/>${lines}
<polygon points="50,94 150,94 138,70 62,70" fill="${p.water}"/>
<ellipse cx="100" cy="82" rx="26" ry="6" fill="#fff" opacity=".18"/><ellipse cx="100" cy="86" rx="12" ry="2.4" fill="none" stroke="#fff" stroke-width=".8" opacity=".6"/>
${petals}<circle cx="100" cy="84" r="2.2" fill="#FFD27A"/>`;
    }
    case 'ghat': {
      const steps = [0, 1, 2, 3, 4]
        .map((i) => `<rect x="${22 + i * 9}" y="${62 + i * 7}" width="${156 - i * 18}" height="7" fill="${i % 2 === 0 ? STEP1 : STEP2}"/>`)
        .join('');
      return `<rect x="70" y="40" width="60" height="22" fill="${a}"/><path d="M72 40 A28 18 0 0 1 128 40Z" fill="${a}"/><circle cx="100" cy="21" r="2.6" fill="${GOLD}"/>
<path d="M82 62 V50 Q90 42 98 50 V62Z" fill="${DARK}" opacity=".75"/><path d="M102 62 V50 Q110 42 118 50 V62Z" fill="${DARK}" opacity=".75"/>
${steps}
<rect x="0" y="97" width="200" height="23" fill="${p.water}"/><line x1="20" y1="104" x2="70" y2="104" stroke="#fff" stroke-width=".9" opacity=".55"/><line x1="110" y1="110" x2="180" y2="110" stroke="#fff" stroke-width=".9" opacity=".55"/>
<circle cx="58" cy="102" r="3" fill="#FFC857"/><circle cx="58" cy="102" r="6" fill="#FFC857" opacity=".25"/><circle cx="128" cy="107" r="3" fill="#FFC857"/><circle cx="128" cy="107" r="6" fill="#FFC857" opacity=".25"/>`;
    }
    case 'hill':
      return `<path d="M8 98 C26 72 54 46 84 40 C106 36 132 44 152 62 C166 74 182 86 194 98Z" fill="${b}" opacity=".9"/>
<path d="M8 98 C26 72 54 46 84 40 C96 38 108 38 118 42 C100 56 84 78 76 98Z" fill="${a}" opacity=".55"/>
<path d="M40 98 C58 84 74 74 98 70" stroke="${GOLD}" stroke-width="1" fill="none" opacity=".5"/>
<rect x="95" y="32" width="12" height="9" fill="${a}"/><path d="M95 32 C96 26 99 24 101 19 C103 24 106 26 107 32Z" fill="${a}"/><circle cx="101" cy="18" r="1.6" fill="${GOLD}"/>
<ellipse cx="40" cy="96" rx="9" ry="6" fill="${p.tree}"/><ellipse cx="160" cy="96" rx="10" ry="6" fill="${p.tree}"/><ellipse cx="146" cy="98" rx="7" ry="5" fill="${p.tree}"/>`;
    default:
      return `<path d="M64 98 V56 Q100 4 136 56 V98Z" fill="${a}"/><path d="M100 14 Q136 56 136 56 V98 H100Z" fill="${b}" opacity=".25"/>
<path d="M76 98 V60 Q100 26 124 60 V98Z" fill="${DARK}" opacity=".78"/><path d="M86 98 V64 Q100 42 114 64 V98Z" fill="${a}" opacity=".35"/>
<circle cx="100" cy="12" r="3" fill="${GOLD}"/><rect x="56" y="98" width="88" height="4" fill="${STEP1}"/><rect x="50" y="102" width="100" height="4" fill="${STEP2}"/>`;
  }
}

function sceneXml(kind: ArtKind, palette: ArtPalette, uid: string, birds: boolean): string {
  const p = PAL[palette];
  const bird = birds
    ? '<path d="M30 26 q2.5 -3 5 0 q2.5 -3 5 0" stroke="#fff" stroke-width="1" fill="none" opacity=".7"/><path d="M52 18 q2 -2.4 4 0 q2 -2.4 4 0" stroke="#fff" stroke-width=".9" fill="none" opacity=".6"/>'
    : '';
  return `<svg width="100%" height="100%" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="${uid}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.s1}"/><stop offset="1" stop-color="${p.s2}"/></linearGradient>
<radialGradient id="${uid}o"><stop offset="0" stop-color="${p.sun}" stop-opacity=".95"/><stop offset="1" stop-color="${p.sun}" stop-opacity="0"/></radialGradient></defs>
<rect width="200" height="120" fill="url(#${uid}s)"/>
<circle cx="150" cy="34" r="34" fill="url(#${uid}o)"/><circle cx="150" cy="34" r="13" fill="${p.sun}"/>
${bird}
<path d="M0 86 C30 70 60 80 92 72 S154 66 200 80 V120 H0Z" fill="${p.far}"/>
<path d="M0 94 C40 84 80 92 118 88 S176 88 200 92 V120 H0Z" fill="${p.far}" opacity=".55"/>
<ellipse cx="14" cy="92" rx="12" ry="8" fill="${p.tree}" opacity=".85"/><ellipse cx="30" cy="95" rx="9" ry="6" fill="${p.tree}" opacity=".7"/><ellipse cx="186" cy="92" rx="13" ry="8" fill="${p.tree}" opacity=".85"/><ellipse cx="172" cy="96" rx="8" ry="5" fill="${p.tree}" opacity=".7"/>
<rect y="98" width="200" height="22" fill="${p.gnd}"/>
${motif(kind, p)}
</svg>`;
}

// One scene per (kind, palette, birds): built once and reused, so a list of many pictures does not rebuild it.
const SCENES = new Map<string, string>();
function sceneFor(kind: ArtKind, palette: ArtPalette, birds: boolean): string {
  const key = `${kind}-${palette}-${birds ? 1 : 0}`;
  let xml = SCENES.get(key);
  if (!xml) {
    xml = sceneXml(kind, palette, `a${key.replace('-', '').replace('-', '')}`, birds);
    SCENES.set(key, xml);
  }
  return xml;
}

function TownArtView({ art, birds = false, style }: { art: PlaceArt; birds?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.fill, style]} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
      <SvgXml xml={sceneFor(art.kind, art.palette, birds)} width="100%" height="100%" />
    </View>
  );
}

export const TownArt = memo(TownArtView, (a, b) => a.art.kind === b.art.kind && a.art.palette === b.art.palette && a.birds === b.birds && a.style === b.style);

const styles = StyleSheet.create({ fill: { overflow: 'hidden' } });
