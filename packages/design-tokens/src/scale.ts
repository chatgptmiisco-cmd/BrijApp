/**
 * Non-colour design tokens (Master Specification §4.1). Body text is 16-18 logical units; Devanagari
 * needs generous line height, so line heights are set per size rather than as a single ratio.
 */

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, huge: 48 } as const;
/** Horizontal page padding for every screen (a 4-point multiple). */
export const screenPadding = 20;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, pill: 999 } as const;
export const minTouchTarget = { ios: 44, android: 48 } as const;

/**
 * Type scale (logical units, before accessibility scaling). Chosen for a calm, premium reading
 * rhythm: large title 28-30, screen title 24, section title 18-20, card title 16, body 15,
 * secondary 12-13, buttons 15, navigation labels 11. `metric` is for live distance/time readouts.
 */
export const fontSizes = {
  nav: 11,
  caption: 12,
  small: 13,
  body: 15,
  button: 15,
  bodyLarge: 16,
  subtitle: 18,
  title: 24,
  headline: 28,
  display: 30,
  metric: 44,
} as const;
export type FontSizeToken = keyof typeof fontSizes;

/** Line height multiplier; Devanagari ascenders/matras need more room than Latin. */
export const lineHeightFor = (size: number, devanagari: boolean): number =>
  Math.round(size * (devanagari ? 1.6 : 1.4));

export const fontWeights = {
  regular: 'regular',
  medium: 'medium',
  semibold: 'semibold',
  bold: 'bold',
} as const;
export type FontWeightToken = keyof typeof fontWeights;

/** Accessibility text-scale presets (optional large-text mode, owner prompt §21). */
export const TEXT_SCALES = ['default', 'large', 'extraLarge'] as const;
export type TextScale = (typeof TEXT_SCALES)[number];
export const textScaleFactor: Readonly<Record<TextScale, number>> = {
  default: 1,
  large: 1.15,
  extraLarge: 1.3,
};

/**
 * The text scale actually applied. The phone's own font-size setting and the in-app large-text
 * preference must NOT multiply (a user already on 130% system text who also picks "Extra large"
 * would otherwise get ~170%). The larger of the two wins, bounded by `max`, and nothing ever shrinks
 * below 1. Text components switch off the platform's automatic scaling and apply this value once.
 */
export function effectiveTextScale(osFontScale: number, preference: number, max = 2): number {
  const os = Number.isFinite(osFontScale) && osFontScale > 0 ? osFontScale : 1;
  const pref = Number.isFinite(preference) && preference > 0 ? preference : 1;
  return Math.min(max, Math.max(1, os, pref));
}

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
