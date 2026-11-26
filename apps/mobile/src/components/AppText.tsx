import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import {
  fontSizes,
  lineHeightFor,
  type FontSizeToken,
  type FontWeightToken,
  type ThemeColors,
} from '@mera-braj/design-tokens';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';

export type TextColorRole =
  'text' | 'textSecondary' | 'primary' | 'onPrimary' | 'onHero' | 'error' | 'success' | 'warning';

export interface AppTextProps extends Omit<TextProps, 'style'> {
  variant?: FontSizeToken;
  weight?: FontWeightToken;
  color?: TextColorRole;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
}

const DEFAULT_WEIGHT: Partial<Record<FontSizeToken, FontWeightToken>> = {
  display: 'bold',
  headline: 'bold',
  title: 'semibold',
  subtitle: 'semibold',
};

/**
 * The only way to render text. Picks the Devanagari or Latin family from the interface language,
 * applies semantic colour roles, the optional large-text preference and Devanagari-safe line
 * heights. Honours the OS font scale (no `allowFontScaling={false}`), so large system text works.
 */
export function AppText({
  variant = 'body',
  weight,
  color = 'text',
  align,
  style,
  ...rest
}: AppTextProps) {
  const { colors, language, textScale } = useTheme();
  const size = Math.round(fontSizes[variant] * textScale);
  const resolvedWeight = weight ?? DEFAULT_WEIGHT[variant] ?? 'regular';

  return (
    <Text
      {...rest}
      style={[
        {
          color: colors[color as keyof ThemeColors],
          fontFamily: fontFamilyFor(language, resolvedWeight),
          fontSize: size,
          lineHeight: lineHeightFor(size, language === 'hi'),
          textAlign: align,
        },
        style,
      ]}
    />
  );
}
