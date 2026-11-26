/**
 * Non-colour design tokens (Master Specification §4.1). Body text is 16-18 logical units; Devanagari
 * needs generous line height, so line heights are set per size rather than as a single ratio.
 */

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const minTouchTarget = { ios: 44, android: 48 } as const;

export const fontSizes = {
  caption: 13,
  small: 14,
  body: 17,
  bodyLarge: 18,
  subtitle: 20,
  title: 24,
  headline: 30,
  display: 38,
} as const;
export type FontSizeToken = keyof typeof fontSizes;

/** Line height multiplier; Devanagari ascenders/matras need more room than Latin. */
export const lineHeightFor = (size: number, devanagari: boolean): number =>
  Math.round(size * (devanagari ? 1.62 : 1.42));

export const fontWeights = { regular: 'regular', semibold: 'semibold', bold: 'bold' } as const;
export type FontWeightToken = keyof typeof fontWeights;

/** Accessibility text-scale presets (optional large-text mode, owner prompt §21). */
export const TEXT_SCALES = ['default', 'large', 'extraLarge'] as const;
export type TextScale = (typeof TEXT_SCALES)[number];
export const textScaleFactor: Readonly<Record<TextScale, number>> = {
  default: 1,
  large: 1.15,
  extraLarge: 1.3,
};

export const motion = {
  /** Milliseconds. Collapsed to 0 when the OS reduced-motion setting is on. */
  fast: 150,
  base: 250,
  slow: 420,
} as const;

export const elevation = {
  none: { shadowOpacity: 0, shadowRadius: 0, shadowOffsetY: 0, elevation: 0 },
  card: { shadowOpacity: 0.08, shadowRadius: 12, shadowOffsetY: 4, elevation: 2 },
  raised: { shadowOpacity: 0.14, shadowRadius: 20, shadowOffsetY: 8, elevation: 6 },
} as const;
