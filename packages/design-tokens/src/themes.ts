import { mix, withAlpha } from './color.ts';
import { activeFestival, type FestivalWindow } from './festivals.ts';
import { FESTIVAL_THEME_IDS, themePalettes, type ThemeId } from './palettes.ts';

/**
 * Semantic theme tokens derived from the owner's palettes (ADR-003). Screens and components use
 * ONLY these roles — never raw hex values. Swatch order in the owner sheet is read as
 * [background, primary/surface-dark, accent, surface, ink]; the mapping per theme is explicit below.
 *
 * Contrast policy (checked by themes.test.ts): body text and secondary text >= 4.5:1 on background
 * and card; primary, status colours >= 4.5:1 as text on background; onPrimary >= 4.5:1 on primary.
 * `accent` is decorative (borders, icons with labels, illustrations) and is NOT used for body text.
 */

export interface ThemeColors {
  background: string;
  /** Raised content surface (cards, sheets). */
  card: string;
  /** Muted fill (chips, inputs, skeletons, selected rows). */
  surface: string;
  /** Faint tint of the primary colour: selected states, soft badges, quiet icon wells. */
  primarySoft: string;
  /** Faint tint of the accent colour: illustrated tiles and decorative washes. */
  accentSoft: string;
  /** Hairline between rows of a grouped list (lighter than `border`). */
  separator: string;
  primary: string;
  onPrimary: string;
  /** Decorative gold/rose/olive accent. Not for body text. */
  accent: string;
  text: string;
  textSecondary: string;
  border: string;
  success: string;
  warning: string;
  error: string;
  /** Scrim behind modals and sheets. */
  overlay: string;
  tabBar: string;
  /** Text/icon colour used on the dark hero image overlays. */
  onHero: string;
}

export interface Theme {
  readonly id: ThemeId;
  readonly name: string;
  readonly isDark: boolean;
  readonly colors: ThemeColors;
  readonly gradients: {
    /** Hero/header wash over imagery. */
    readonly hero: readonly [string, string];
    /** Soft card highlight. */
    readonly card: readonly [string, string];
    /** Primary call-to-action fill. */
    readonly primary: readonly [string, string];
    /** Rich brand wash for hero and immersive surfaces (text on it uses `onHero`). */
    readonly brand: readonly [string, string];
  };
}

const WHITE = '#FFFFFF';

function lightTheme(
  id: ThemeId,
  extra: { success: string; warning: string; error: string; secondaryMix: number },
): Theme {
  const p = themePalettes[id];
  const [bg, primary, accent, surface, ink] = p.swatches;
  const card = mix(bg, WHITE, 0.6);
  return {
    id,
    name: p.name,
    isDark: false,
    colors: {
      background: bg,
      card,
      surface,
      primarySoft: mix(bg, primary, 0.08),
      accentSoft: mix(bg, accent, 0.3),
      separator: mix(bg, ink, 0.09),
      primary,
      onPrimary: bg,
      accent,
      text: ink,
      textSecondary: mix(ink, bg, extra.secondaryMix),
      border: mix(surface, ink, 0.14),
      success: extra.success,
      warning: extra.warning,
      error: extra.error,
      overlay: withAlpha(ink, 0.55),
      tabBar: card,
      onHero: '#FFFFFF',
    },
    gradients: {
      hero: [withAlpha(ink, 0), withAlpha(ink, 0.78)],
      card: [card, surface],
      primary: [primary, mix(primary, ink, 0.32)],
      brand: [mix(primary, ink, 0.12), mix(primary, ink, 0.62)],
    },
  };
}

const vrindavan = lightTheme('vrindavan', {
  success: '#2F6B4F',
  warning: '#8A5A00',
  error: '#B3261E',
  secondaryMix: 0.3,
});
const radhaRani = lightTheme('radhaRani', {
  success: '#2F6B4F',
  warning: '#8A5A00',
  error: '#A8201A',
  secondaryMix: 0.22,
});
const govardhan = lightTheme('govardhan', {
  success: '#2B6B3F',
  warning: '#7A5200',
  error: '#B3261E',
  secondaryMix: 0.25,
});

function darkTheme(id: ThemeId, o: { brandTint: string; goldDeep: string }): Theme {
  const p = themePalettes[id];
  const [bg, cardColor, gold, cream, steel] = p.swatches;
  return {
    id,
    name: p.name,
    isDark: true,
    colors: {
      background: bg,
      card: cardColor,
      surface: mix(bg, cardColor, 0.55),
      primarySoft: mix(bg, gold, 0.14),
      accentSoft: mix(bg, steel, 0.22),
      separator: mix(bg, cream, 0.1),
      primary: gold,
      onPrimary: bg,
      accent: steel,
      text: cream,
      textSecondary: mix(cream, cardColor, 0.3),
      border: mix(cardColor, cream, 0.16),
      success: '#7BC8A0',
      warning: '#E6B85C',
      error: '#F2A29B',
      overlay: withAlpha('#000000', 0.62),
      tabBar: mix(bg, cardColor, 0.4),
      onHero: cream,
    },
    gradients: {
      hero: [withAlpha(bg, 0), withAlpha(bg, 0.88)],
      card: [cardColor, mix(bg, cardColor, 0.55)],
      primary: [gold, mix(gold, o.goldDeep, 0.5)],
      brand: [mix(cardColor, o.brandTint, 0.45), mix(bg, '#000000', 0.25)],
    },
  };
}

const shyam = darkTheme('shyam', { brandTint: '#2F4A86', goldDeep: '#8A6F2E' });

const LIGHT_STATUS = { success: '#2F6B4F', warning: '#8A5A00', error: '#B3261E', secondaryMix: 0.28 };

const festival = {
  diwali: darkTheme('diwali', { brandTint: '#8A2A1A', goldDeep: '#9A5A12' }),
  holi: lightTheme('holi', LIGHT_STATUS),
  rakshaBandhan: lightTheme('rakshaBandhan', LIGHT_STATUS),
  janmashtami: lightTheme('janmashtami', LIGHT_STATUS),
  navratri: lightTheme('navratri', LIGHT_STATUS),
  dussehra: lightTheme('dussehra', LIGHT_STATUS),
  ganeshChaturthi: lightTheme('ganeshChaturthi', LIGHT_STATUS),
  makarSankranti: lightTheme('makarSankranti', LIGHT_STATUS),
  mahaShivratri: darkTheme('mahaShivratri', { brandTint: '#3A4A8A', goldDeep: '#6F7FB0' }),
  ramNavami: lightTheme('ramNavami', LIGHT_STATUS),
};

export const themes: Readonly<Record<ThemeId, Theme>> = {
  vrindavan,
  shyam,
  radhaRani,
  govardhan,
  ...festival,
};

/**
 * What the user picks in settings: a concrete theme, "festival" (the festival theme during a festival,
 * otherwise follow the device appearance), or "system" (follow the device appearance).
 */
export type ThemeChoice = ThemeId | 'system' | 'festival';
export const THEME_CHOICES: readonly ThemeChoice[] = [
  'system',
  'festival',
  'vrindavan',
  'shyam',
  'radhaRani',
  'govardhan',
  ...FESTIVAL_THEME_IDS,
];

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === 'string' && (THEME_CHOICES as readonly string[]).includes(value);
}

/**
 * Resolve the active theme. `system` follows the OS appearance: light -> Vrindavan (the default
 * theme), dark -> Shyam (the dark theme). An unknown OS scheme falls back to Vrindavan. `festival`
 * uses the festival theme for `day` ("YYYY-MM-DD", local) when one is in force, else behaves as `system`.
 */
export function resolveTheme(
  choice: ThemeChoice,
  systemScheme: 'light' | 'dark' | null | undefined,
  day?: string,
  windows?: readonly FestivalWindow[],
): Theme {
  if (choice === 'festival') {
    const fest = day ? activeFestival(day, windows) : null;
    if (fest) return themes[fest];
    return systemScheme === 'dark' ? shyam : vrindavan;
  }
  if (choice === 'system') return systemScheme === 'dark' ? shyam : vrindavan;
  return themes[choice];
}
