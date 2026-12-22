/**
 * Fixed devotional accents shared by hero actions. The gold pill sits on the maroon hero in every theme,
 * so its colours are constants chosen for contrast (label #5A1220 on #F4DDA3 is about 9:1).
 */
export const GOLD_GRADIENT = ['#F7E5B0', '#E2BC6C'] as const;
export const GOLD_LABEL = '#5A1220';
export const GOLD_LINE = '#E6C885';

/** Tile washes taken from the approved Home reference (light themes). Dark themes derive their own from the palette. */
export const TILE_WASH = {
  blush: ['#F9E1DC', '#FBE8E3'],
  sand: ['#FCE8CC', '#F8E2C3'],
  parchment: ['#F5E8DB', '#EFDDCC'],
  cream: ['#FBF0D9', '#F5E2B8'],
  rose: ['#F8E4E6', '#F0D3D8'],
  maroon: ['#9C2538', '#801F31'],
  row: '#FDF5E9',
} as const;

/** Two-stop wash for a soft tile: the approved light-theme colours, or palette-derived ones in dark themes. */
export function tileWash(
  tone: 'blush' | 'sand' | 'parchment',
  colors: { primarySoft: string; accentSoft: string },
  isDark: boolean,
  mixer: (a: string, b: string, t: number) => string,
): readonly [string, string] {
  if (!isDark) return TILE_WASH[tone];
  return tone === 'blush'
    ? [mixer(colors.primarySoft, '#F6C6C0', 0.4), mixer(colors.primarySoft, '#FFFFFF', 0.7)]
    : tone === 'sand'
      ? [mixer(colors.accentSoft, '#FFF1D8', 0.5), mixer(colors.accentSoft, '#D8B66A', 0.35)]
      : [mixer(colors.accentSoft, '#FFF4EA', 0.55), mixer(colors.accentSoft, '#E7D4BC', 0.4)];
}
