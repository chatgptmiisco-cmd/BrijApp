import { Text, useWindowDimensions, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import {
  effectiveTextScale,
  fontSizes,
  lineHeightFor,
  type FontSizeToken,
  type FontWeightToken,
  mix,
  type ThemeColors,
} from '@mera-braj/design-tokens';
import { usesTallScript } from '@mera-braj/i18n';
import { displayFontFamily, displaySizeFactor, fontFamilyFor, robotoFamily, serifBodyFamily } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';

export type TextColorRole =
  'text' | 'heading' | 'textSecondary' | 'primary' | 'onPrimary' | 'onHero' | 'error' | 'success' | 'warning';

export interface AppTextProps extends Omit<TextProps, 'style' | 'allowFontScaling'> {
  variant?: FontSizeToken;
  weight?: FontWeightToken;
  color?: TextColorRole;
  align?: TextStyle['textAlign'];
  /** Editorial serif heading face (titles and greetings only; never for numbers, buttons or controls). */
  display?: boolean;
  /** Italic for the display face (Latin languages only; the greeting). */
  italic?: boolean;
  /** Serif body face for short descriptive lines (Latin languages only; other scripts keep their own family). */
  serif?: boolean;
  /** Roboto face (Explore screen); Latin languages only. */
  roboto?: boolean;
  /** Upper bound for the applied scale (tight layouts such as the tab bar use ~1.2). */
  maxScale?: number;
  style?: StyleProp<TextStyle>;
}

const DEFAULT_WEIGHT: Partial<Record<FontSizeToken, FontWeightToken>> = {
  metric: 'bold',
  display: 'bold',
  headline: 'bold',
  title: 'bold',
  subtitle: 'semibold',
  bodyLarge: 'semibold',
  button: 'semibold',
  nav: 'medium',
};

/** The one text scale in effect for the current phone setting + in-app preference (applied once). */
export function useTextScale(maxScale = 2): number {
  const { textScale } = useTheme();
  const { fontScale } = useWindowDimensions();
  return effectiveTextScale(fontScale, textScale, maxScale);
}

/**
 * The only way to render text. Picks the Devanagari or Latin family from the interface language,
 * applies semantic colour roles and Devanagari-safe line heights.
 *
 * Scaling: the platform's automatic font scaling is OFF (`allowFontScaling={false}`) and one scale
 * is applied here — the larger of the phone's font-size setting and the in-app large-text
 * preference, never their product (see `effectiveTextScale`).
 */
export function AppText({
  variant = 'body',
  weight,
  color = 'text',
  align,
  display = false,
  italic = false,
  serif = false,
  roboto = false,
  maxScale,
  style,
  ...rest
}: AppTextProps) {
  const { colors, language } = useTheme();
  const scale = useTextScale(maxScale);
  const size = Math.round(fontSizes[variant] * scale * (display ? displaySizeFactor(language) : 1));
  const resolvedWeight = weight ?? DEFAULT_WEIGHT[variant] ?? 'regular';

  return (
    <Text
      {...rest}
      allowFontScaling={false}
      style={[
        {
          color: color === 'heading' ? mix(colors.text, colors.primary, 0.55) : colors[color as keyof ThemeColors],
          fontFamily: display
            ? displayFontFamily(language, italic)
            : (roboto ? robotoFamily(language, resolvedWeight) : serif ? serifBodyFamily(language, resolvedWeight) : null) ??
              fontFamilyFor(language, resolvedWeight),
          fontSize: size,
          lineHeight: lineHeightFor(size, usesTallScript(language)),
          textAlign: align,
        },
        style,
      ]}
    />
  );
}
