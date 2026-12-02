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
  maroon: ['#9C2538', '#801F31'],
  row: '#FDF5E9',
} as const;
