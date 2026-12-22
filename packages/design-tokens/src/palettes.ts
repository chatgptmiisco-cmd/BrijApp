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

export const BASE_THEME_IDS = ['vrindavan', 'shyam', 'radhaRani', 'govardhan'] as const;
export type BaseThemeId = (typeof BASE_THEME_IDS)[number];

/** Festival themes. The id is the stable key (the admin console will reference it); the name is looked up in i18n. */
export const FESTIVAL_THEME_IDS = [
  'diwali',
  'holi',
  'rakshaBandhan',
  'janmashtami',
  'navratri',
  'dussehra',
  'ganeshChaturthi',
  'makarSankranti',
  'mahaShivratri',
  'ramNavami',
] as const;
export type FestivalThemeId = (typeof FESTIVAL_THEME_IDS)[number];

export const THEME_IDS = [...BASE_THEME_IDS, ...FESTIVAL_THEME_IDS] as const;
export type ThemeId = BaseThemeId | FestivalThemeId;

/** Festival palettes. Same swatch order; dark ones use [background, card, primary, text, accent] like Shyam. */
const festivalPalettes: Readonly<Record<FestivalThemeId, ThemeSwatches>> = {
  diwali: {
    id: 'diwali',
    name: 'Diwali',
    description: 'Festival of lights: night maroon and diya gold',
    swatches: ['#1F0F12', '#3B1A1F', '#F2B84B', '#FBEBD0', '#E58A3A'],
    isDark: true,
  },
  holi: {
    id: 'holi',
    name: 'Holi',
    description: 'Festival of colours: gulal magenta and saffron',
    swatches: ['#FFF7FB', '#B0246B', '#F2A93B', '#F6DDEB', '#33202C'],
    isDark: false,
  },
  rakshaBandhan: {
    id: 'rakshaBandhan',
    name: 'Raksha Bandhan',
    description: 'Rakhi red and gold on soft blush',
    swatches: ['#FFF4F1', '#A61F2E', '#D9A441', '#F5DDD2', '#3A2023'],
    isDark: false,
  },
  janmashtami: {
    id: 'janmashtami',
    name: 'Janmashtami',
    description: 'Krishna blue with peacock and gold',
    swatches: ['#F1F5FB', '#2B4A8C', '#D3B678', '#DCE5F2', '#1E2A44'],
    isDark: false,
  },
  navratri: {
    id: 'navratri',
    name: 'Navratri',
    description: 'Garba plum and marigold',
    swatches: ['#FDF3FA', '#7B2A8C', '#E8A317', '#F1DCF0', '#2D1A33'],
    isDark: false,
  },
  dussehra: {
    id: 'dussehra',
    name: 'Dussehra',
    description: 'Victory maroon and golden cream',
    swatches: ['#FFF9EA', '#7A1F3D', '#D4A02C', '#F4E6C2', '#34211F'],
    isDark: false,
  },
  ganeshChaturthi: {
    id: 'ganeshChaturthi',
    name: 'Ganesh Chaturthi',
    description: 'Sindoor orange and marigold',
    swatches: ['#FFF5EA', '#B2410A', '#E8A317', '#F8DFC4', '#3A2414'],
    isDark: false,
  },
  makarSankranti: {
    id: 'makarSankranti',
    name: 'Makar Sankranti',
    description: 'Kite-sky blue and sun orange',
    swatches: ['#F3F8FC', '#0B5C8C', '#F29E38', '#D8E8F3', '#1B2B38'],
    isDark: false,
  },
  mahaShivratri: {
    id: 'mahaShivratri',
    name: 'Maha Shivratri',
    description: 'Moonlit night, ash and silver',
    swatches: ['#10131C', '#1E2330', '#C3CCEC', '#EAECF6', '#7F8DB8'],
    isDark: true,
  },
  ramNavami: {
    id: 'ramNavami',
    name: 'Ram Navami',
    description: 'Saffron and sunlit gold',
    swatches: ['#FFF7E0', '#8F4A00', '#E5A23B', '#F6E2B0', '#35260F'],
    isDark: false,
  },
};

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
  ...festivalPalettes,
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
