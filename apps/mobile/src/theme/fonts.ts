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
import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { Roboto_500Medium } from '@expo-google-fonts/roboto/500Medium';
import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular';
import { Lora_500Medium } from '@expo-google-fonts/lora/500Medium';
import { Lora_700Bold } from '@expo-google-fonts/lora/700Bold';
import { Lora_700Bold_Italic } from '@expo-google-fonts/lora/700Bold_Italic';
import { NotoSerifDevanagari_600SemiBold } from '@expo-google-fonts/noto-serif-devanagari/600SemiBold';
import { NotoSerifGujarati_600SemiBold } from '@expo-google-fonts/noto-serif-gujarati/600SemiBold';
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
  // Display (devotional headings): one semibold weight per script keeps the download small.
  Roboto_400Regular,
  Roboto_500Medium,
  Lora_400Regular,
  Lora_500Medium,
  Lora_700Bold,
  Lora_700Bold_Italic,
  NotoSerifDevanagari_600SemiBold,
  NotoSerifGujarati_600SemiBold,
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

/**
 * Serif display family for editorial headings (screen titles, section titles, the greeting). Lora
 * for English and Hinglish, Noto Serif Devanagari for Hindi, Noto Serif Gujarati for Gujarati
 * (all SIL OFL 1.1). Buttons, numbers, GPS figures and navigation keep the sans families.
 */
export function displayFontFamily(language: Locale, italic = false): string {
  return language === 'hi'
    ? 'NotoSerifDevanagari_600SemiBold'
    : language === 'gu'
      ? 'NotoSerifGujarati_600SemiBold'
      : italic
        ? 'Lora_700Bold_Italic'
        : 'Lora_700Bold';
}

/** Serif for short descriptive lines (captions, taglines) on Latin-script languages; Hindi and Gujarati keep their sans family. */
export function serifBodyFamily(language: Locale, weight: FontWeightToken): string | null {
  if (language === 'hi' || language === 'gu') return null;
  return weight === 'regular' ? 'Lora_400Regular' : weight === 'medium' ? 'Lora_500Medium' : 'Lora_700Bold';
}

/** Roboto (the phone's own sans look) for the Explore screen on Latin-script languages; other scripts keep their family. */
export function robotoFamily(language: Locale, weight: FontWeightToken): string | null {
  if (language === 'hi' || language === 'gu') return null;
  return weight === 'regular' ? 'Roboto_400Regular' : 'Roboto_500Medium';
}

/** Lora has a normal x-height, so Latin headings are drawn at their nominal size. */
export function displaySizeFactor(_language: Locale): number {
  return 1;
}

/** Loads every font file once. The root layout holds the splash until this reports loaded. */
export function useAppFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts(FONT_FILES);
  return { loaded, error };
}
