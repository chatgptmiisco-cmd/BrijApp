import { useFonts } from 'expo-font';
// Per-weight imports: importing from the package root would bundle EVERY weight (about 1.4 MB unused).
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { NotoSansGujarati_400Regular } from '@expo-google-fonts/noto-sans-gujarati/400Regular';
import { NotoSansGujarati_500Medium } from '@expo-google-fonts/noto-sans-gujarati/500Medium';
import { NotoSansGujarati_600SemiBold } from '@expo-google-fonts/noto-sans-gujarati/600SemiBold';
import { NotoSansGujarati_700Bold } from '@expo-google-fonts/noto-sans-gujarati/700Bold';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_600SemiBold } from '@expo-google-fonts/noto-sans-devanagari/600SemiBold';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { type FontWeightToken } from '@mera-braj/design-tokens';
import { type Locale } from '@mera-braj/i18n';

/**
 * Manrope (Latin: English and Hinglish), Noto Sans Devanagari (Hindi) and Noto Sans Gujarati
 * (Gujarati) — all SIL Open Font License 1.1, shipped as the `@expo-google-fonts/*` packages (see docs/CONTENT_ASSET_REGISTER.md).
 * Hindi and Gujarati use their own script family (each also carries Latin glyphs for mixed text such as
 * GPS and km). Four weights each:
 * regular / medium / semibold / bold. Fonts load at runtime with `expo-font`, so no native rebuild.
 */
const FONT_FILES = {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_500Medium,
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
  NotoSansGujarati_400Regular,
  NotoSansGujarati_500Medium,
  NotoSansGujarati_600SemiBold,
  NotoSansGujarati_700Bold,
};

const WEIGHT_SUFFIX: Record<FontWeightToken, string> = {
  regular: '400Regular',
  medium: '500Medium',
  semibold: '600SemiBold',
  bold: '700Bold',
};

export function fontFamilyFor(language: Locale, weight: FontWeightToken): string {
  const family =
    language === 'hi' ? 'NotoSansDevanagari' : language === 'gu' ? 'NotoSansGujarati' : 'Manrope';
  return `${family}_${WEIGHT_SUFFIX[weight]}`;
}

/** Loads every font file once. The root layout holds the splash until this reports loaded. */
export function useAppFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts(FONT_FILES);
  return { loaded, error };
}
