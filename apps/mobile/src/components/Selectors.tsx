import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LOCALES, type Locale } from '@mera-braj/i18n';
import {
  radius,
  spacing,
  THEME_CHOICES,
  themes,
  type Theme,
  type ThemeChoice,
} from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';

/** A miniature of a theme drawn in ITS OWN colours, so the choice is previewed before applying. */
function ThemePreview({ theme }: { theme: Theme }) {
  const c = theme.colors;
  return (
    <View style={[styles.preview, { backgroundColor: c.background, borderColor: c.border }]}>
      <View style={[styles.previewBar, { backgroundColor: c.primary }]} />
      <View style={[styles.previewCard, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={[styles.previewLine, { backgroundColor: c.text }]} />
        <View
          style={[styles.previewLine, styles.previewShort, { backgroundColor: c.textSecondary }]}
        />
      </View>
      <View style={[styles.previewDot, { backgroundColor: c.accent }]} />
    </View>
  );
}

function SystemPreview() {
  return (
    <View style={styles.systemPreview}>
      <View style={styles.half}>
        <ThemePreview theme={themes.vrindavan} />
      </View>
      <View style={styles.half}>
        <ThemePreview theme={themes.shyam} />
      </View>
    </View>
  );
}

interface ThemeSelectorProps {
  value: ThemeChoice;
  onChange: (value: ThemeChoice) => void;
}

/** Theme picker with live previews. Selection is shown by a check mark and border, not colour alone. */
export function ThemeSelector({ value, onChange }: ThemeSelectorProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {THEME_CHOICES.map((choice) => {
        const selected = choice === value;
        const name = t(`settings.theme.${choice}`);
        const description = t(`settings.theme.${choice}Description`);
        return (
          <PressableScale
            key={choice}
            onPress={() => onChange(choice)}
            feedback
            accessibilityRole="radio"
            accessibilityLabel={t('settings.theme.optionLabel', {
              name,
              state: t(selected ? 'settings.theme.selected' : 'settings.theme.notSelected'),
            })}
            accessibilityHint={description}
            accessibilityState={{ selected }}
            style={[
              styles.option,
              {
                backgroundColor: colors.card,
                borderColor: selected ? colors.primary : colors.border,
                borderWidth: selected ? 2 : 1,
              },
            ]}
          >
            {choice === 'system' ? <SystemPreview /> : <ThemePreview theme={themes[choice]} />}
            <View style={styles.optionText}>
              <AppText weight="semibold">{name}</AppText>
              <AppText variant="small" color="textSecondary">
                {description}
              </AppText>
            </View>
            {selected ? (
              <Check size={22} color={colors.primary} strokeWidth={2.5} />
            ) : (
              <View style={styles.checkSpace} />
            )}
          </PressableScale>
        );
      })}
    </View>
  );
}

interface LanguageSelectorProps {
  value: Locale;
  onChange: (value: Locale) => void;
}

export function LanguageSelector({ value, onChange }: LanguageSelectorProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {LOCALES.map((locale) => {
        const selected = locale === value;
        const name = LANGUAGE_NATIVE_NAMES[locale];
        return (
          <PressableScale
            key={locale}
            onPress={() => onChange(locale)}
            feedback
            accessibilityRole="radio"
            accessibilityLabel={t('settings.language.optionLabel', {
              name,
              state: t(selected ? 'settings.theme.selected' : 'settings.theme.notSelected'),
            })}
            accessibilityState={{ selected }}
            style={[
              styles.option,
              styles.languageOption,
              {
                backgroundColor: colors.card,
                borderColor: selected ? colors.primary : colors.border,
                borderWidth: selected ? 2 : 1,
              },
            ]}
          >
            <AppText variant="bodyLarge" weight="semibold" style={styles.optionText}>
              {name}
            </AppText>
            {selected ? (
              <Check size={22} color={colors.primary} strokeWidth={2.5} />
            ) : (
              <View style={styles.checkSpace} />
            )}
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    minHeight: 64,
  },
  languageOption: { minHeight: 60, paddingHorizontal: spacing.lg },
  optionText: { flex: 1, gap: 2 },
  checkSpace: { width: 22, height: 22 },
  preview: {
    width: 64,
    height: 52,
    borderRadius: radius.sm,
    borderWidth: 1,
    padding: 6,
    gap: 4,
    overflow: 'hidden',
  },
  previewBar: { height: 8, borderRadius: 4, width: '60%' },
  previewCard: {
    flex: 1,
    borderRadius: 6,
    borderWidth: 1,
    padding: 4,
    gap: 3,
    justifyContent: 'center',
  },
  previewLine: { height: 3, borderRadius: 2, width: '85%' },
  previewShort: { width: '55%' },
  previewDot: { position: 'absolute', right: 6, top: 6, width: 8, height: 8, borderRadius: 4 },
  systemPreview: {
    width: 64,
    height: 52,
    flexDirection: 'row',
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  half: { width: 32, height: 52, overflow: 'hidden' },
});
