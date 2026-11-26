import { useFonts } from 'expo-font';
import {
  NotoSans_400Regular,
  NotoSans_600SemiBold,
  NotoSans_700Bold,
} from '@expo-google-fonts/noto-sans';
import {
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
} from '@expo-google-fonts/noto-sans-devanagari';
import { type FontWeightToken } from '@mera-braj/design-tokens';
import { type Locale } from '@mera-braj/i18n';

/**
 * Noto Sans (Latin) and Noto Sans Devanagari — both SIL Open Font License 1.1 (see
 * docs/CONTENT_ASSET_REGISTER.md). Hindi uses the Devanagari family (it also contains Latin glyphs
 * for mixed text); English and Hinglish use Noto Sans. Weights: regular / semibold / bold only.
 */
const FONT_FILES = {
  NotoSans_400Regular,
  NotoSans_600SemiBold,
  NotoSans_700Bold,
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
};

const WEIGHT_SUFFIX: Record<FontWeightToken, string> = {
  regular: '400Regular',
  semibold: '600SemiBold',
  bold: '700Bold',
};

export function fontFamilyFor(language: Locale, weight: FontWeightToken): string {
  const family = language === 'hi' ? 'NotoSansDevanagari' : 'NotoSans';
  return `${family}_${WEIGHT_SUFFIX[weight]}`;
}

/** Loads every font file once. The root layout holds the splash until this reports loaded. */
export function useAppFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts(FONT_FILES);
  return { loaded, error };
}
