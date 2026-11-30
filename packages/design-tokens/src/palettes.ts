/**
 * Raw theme swatches supplied by the product owner (docs/design-references/theme-palettes.png).
 *
 * Phase 01 only records the owner-supplied palette. Phase 02 maps these into semantic tokens
 * (background, surface, primary, text, border, status, gradients...) and the theme engine.
 * Screens must never import these raw values directly.
 *
 * NOTE: these differ from the proposed palette in the Master Specification §4.1; the owner's
 * latest prompt takes precedence (see docs/adr/ADR-003-theme-palettes.md).
 */

export const THEME_IDS = ['vrindavan', 'shyam', 'radhaRani', 'govardhan'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Five ordered swatches per theme, exactly as shown in the owner's palette sheet. */
export interface ThemeSwatches {
  readonly id: ThemeId;
  readonly name: string;
  readonly description: string;
  /** Order: [background, primary, accent, surface, ink-or-secondary]. Semantic mapping is Phase 02. */
  readonly swatches: readonly [string, string, string, string, string];
  /** Whether the base appearance is dark (drives status bar and system-appearance pairing). */
  readonly isDark: boolean;
}

export const themePalettes: Readonly<Record<ThemeId, ThemeSwatches>> = {
  vrindavan: {
    id: 'vrindavan',
    name: 'Vrindavan',
    description: 'Premium default theme',
    swatches: ['#FDF6EF', '#8C1F30', '#BA9655', '#E9DAC3', '#302520'],
    isDark: false,
  },
  shyam: {
    id: 'shyam',
    name: 'Shyam',
    description: 'Krishna-inspired dark theme',
    swatches: ['#10182E', '#233456', '#D3B678', '#EEE5D2', '#8294B8'],
    isDark: true,
  },
  radhaRani: {
    id: 'radhaRani',
    name: 'Radha Rani',
    description: 'Soft devotional rose theme',
    swatches: ['#FFF2F3', '#AD4167', '#D9A4AA', '#F3DFE2', '#623347'],
    isDark: false,
  },
  govardhan: {
    id: 'govardhan',
    name: 'Govardhan',
    description: 'Natural and peaceful theme',
    swatches: ['#F5F3E8', '#355943', '#9C9C68', '#D9CEAE', '#354439'],
    isDark: false,
  },
};

export const DEFAULT_THEME_ID: ThemeId = 'vrindavan';
