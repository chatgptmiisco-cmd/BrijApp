import { useMemo } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { mix, type ThemeColors } from '@mera-braj/design-tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { ART, type ArtName, type ArtPalette } from './svg';

/** Width / height of each illustration's viewBox (so callers only give one dimension). */
const ASPECT: Record<ArtName, number> = {
  feather: 1,
  lotus: 1,
  templeArch: 1,
  flute: 260 / 200,
  tulsi: 1,
  hills: 360 / 160,
  heroHills: 360 / 160,
  heroScene: 300 / 170,
  brandMark: 1,
  pathScene: 220 / 180,
  malaLeaves: 200 / 180,
};

/** Illustration colours from the active theme. `onBrand` is for art drawn over the brand gradient. */
export function artPalette(colors: ThemeColors, isDark: boolean, onBrand = false): ArtPalette {
  if (onBrand) {
    return {
      ink: colors.onHero,
      primary: colors.onHero,
      accent: colors.onHero,
      light: mix(colors.onHero, '#000000', 0.12),
      gold: isDark ? '#D3B678' : '#E6CB8A',
    };
  }
  return {
    ink: colors.text,
    primary: colors.primary,
    accent: colors.accent,
    light: isDark ? mix(colors.card, colors.text, 0.3) : colors.card,
    gold: isDark ? '#D3B678' : '#C9A45C',
  };
}

interface ArtProps {
  name: ArtName;
  /** Rendered width in logical units; height follows the illustration's aspect ratio. */
  width: number;
  onBrand?: boolean;
  opacity?: number;
  style?: StyleProp<ViewStyle>;
}

/** Decorative illustration. Hidden from screen readers: it never carries information. */
export function Art({ name, width, onBrand = false, opacity = 1, style }: ArtProps) {
  const { colors, isDark } = useTheme();
  const xml = useMemo(
    () => ART[name](artPalette(colors, isDark, onBrand)),
    [name, colors, isDark, onBrand],
  );
  return (
    <SvgXml
      xml={xml}
      width={width}
      height={width / ASPECT[name]}
      opacity={opacity}
      style={style}
      {...(Platform.OS === 'web' ? { 'aria-hidden': true } : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const })}
    />
  );
}
