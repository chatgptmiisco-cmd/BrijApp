import { Image } from 'expo-image';
import { Check } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LOCALES, type Locale } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { LANGUAGE_DESCRIPTIONS, LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { artwork } from '@/theme/artwork';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';

/** The sign of each language inside its round badge. */
const GLYPH: Record<Locale, string> = { hi: 'हि', en: 'En', hinglish: 'Aa', gu: 'ગુ' };

/**
 * Language choice as four cards (two by two): the script in a round badge, the name in its own script and a one-line description.
 * The chosen card has a gold border and a tick; under the cards a welcome card shows the app's greeting in that language.
 */
export function LanguageCards({ value, onChange }: { value: Locale; onChange: (value: Locale) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const feather = artwork('icon.peacock-feather');
  return (
    <View style={styles.wrap}>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {LOCALES.map((locale) => {
          const selected = locale === value;
          const name = LANGUAGE_NATIVE_NAMES[locale];
          return (
            <PressableScale
              key={locale}
              onPress={() => onChange(locale)}
              accessibilityRole="radio"
              accessibilityLabel={t('settings.language.optionLabel', { name, state: t(selected ? 'settings.theme.selected' : 'settings.theme.notSelected') })}
              accessibilityHint={LANGUAGE_DESCRIPTIONS[locale]}
              accessibilityState={{ selected }}
              style={[styles.card, { backgroundColor: selected ? colors.accentSoft : colors.card, borderColor: selected ? colors.accent : colors.separator }]}
            >
              <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
                <Text allowFontScaling={false} style={{ color: colors.primary, fontFamily: fontFamilyFor(locale, 'bold'), fontSize: 20, lineHeight: 30 }}>{GLYPH[locale]}</Text>
              </View>
              {selected ? (
                <View style={[styles.tick, { backgroundColor: colors.primary }]}>
                  <Check size={14} color={colors.onPrimary} strokeWidth={3} />
                </View>
              ) : null}
              <Text allowFontScaling={false} style={{ color: colors.text, fontFamily: fontFamilyFor(locale, 'bold'), fontSize: 19, lineHeight: 28, marginTop: spacing.sm }}>{name}</Text>
              <Text allowFontScaling={false} style={{ color: colors.textSecondary, fontFamily: fontFamilyFor(locale, 'regular'), fontSize: 13, lineHeight: 19 }}>{LANGUAGE_DESCRIPTIONS[locale]}</Text>
            </PressableScale>
          );
        })}
      </View>
      <View style={[styles.preview, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        {feather ? <Image source={feather} contentFit="contain" style={styles.feather} accessible={false} /> : null}
        <View style={styles.previewText}>
          <AppText variant="bodyLarge" display weight="bold">{t('onboarding.previewTitle')}</AppText>
          <AppText variant="small" color="primary">{t('onboarding.previewLine')}</AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: { width: '48%', flexGrow: 1, borderRadius: 22, borderWidth: 2, padding: 14, minHeight: 138 },
  badge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', top: 12, right: 12, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg },
  feather: { width: 40, height: 40 },
  previewText: { flex: 1 },
});
