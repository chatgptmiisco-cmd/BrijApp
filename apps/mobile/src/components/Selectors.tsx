import { Check } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LOCALES, type Locale } from '@mera-braj/i18n';
import {
  radius,
  spacing,
  THEME_CHOICES,
  FESTIVAL_THEME_IDS,
  activeFestival,
  localDayKey,
  nextFestival,
  themes,
  type Theme,
  type ThemeChoice,
} from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { LANGUAGE_DESCRIPTIONS, LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';

const PREVIEW_HEIGHT = 172;

/**
 * A miniature of the app drawn in a theme's OWN colours so the choice is previewed before applying:
 * background, typography (a real "Aa" in the app font), card surface, primary button, accent colour
 * and the navigation bar with its selected pill.
 */
export function ThemePreview({ theme, language }: { theme: Theme; language: Locale }) {
  const c = theme.colors;
  return (
    <View style={[styles.preview, { backgroundColor: c.background }]}>
      <View style={styles.previewHeader}>
        <Text
          allowFontScaling={false}
          style={{ color: c.text, fontFamily: fontFamilyFor(language, 'bold'), fontSize: 22, lineHeight: 28 }}
        >
          Aa
        </Text>
        <View style={[styles.previewDot, { backgroundColor: c.accent }]} />
      </View>
      <View style={[styles.previewCard, { backgroundColor: c.card }]}>
        <View style={[styles.previewLine, { backgroundColor: c.text }]} />
        <View style={[styles.previewLine, styles.previewShort, { backgroundColor: c.textSecondary }]} />
        <View style={[styles.previewChip, { backgroundColor: c.accentSoft }]} />
      </View>
      <View style={[styles.previewButton, { backgroundColor: c.primary }]}>
        <View style={[styles.previewButtonLabel, { backgroundColor: c.onPrimary }]} />
      </View>
      <View style={[styles.previewNav, { backgroundColor: c.tabBar, borderTopColor: c.separator }]}>
        <View style={[styles.previewNavPill, { backgroundColor: c.primarySoft }]}>
          <View style={[styles.previewNavIcon, { backgroundColor: c.primary }]} />
        </View>
        <View style={[styles.previewNavIcon, { backgroundColor: c.textSecondary }]} />
        <View style={[styles.previewNavCentre, { backgroundColor: c.primary }]} />
        <View style={[styles.previewNavIcon, { backgroundColor: c.textSecondary }]} />
      </View>
    </View>
  );
}

/** "Match my phone": the light and the dark theme split down the middle. */
export function SystemPreview({ language }: { language: Locale }) {
  return (
    <View style={[styles.preview, styles.systemPreview]}>
      <View style={styles.half}>
        <View style={styles.halfInner}>
          <ThemePreview theme={themes.vrindavan} language={language} />
        </View>
      </View>
      <View style={styles.half}>
        <View style={[styles.halfInner, styles.halfInnerRight]}>
          <ThemePreview theme={themes.shyam} language={language} />
        </View>
      </View>
    </View>
  );
}

/** "Festival themes": previews the festival theme in force today, else the next one coming up. */
export function festivalPreviewTheme(): Theme {
  const today = localDayKey(new Date());
  const id = activeFestival(today) ?? nextFestival(today)?.theme ?? 'holi';
  return themes[id];
}

interface ThemeSelectorProps {
  value: ThemeChoice;
  onChange: (value: ThemeChoice) => void;
}

/**
 * Theme picker: two-column grid of live previews. Selection is shown by a ring AND a check badge,
 * never colour alone. Match-my-phone spans the full width. Applying is immediate.
 */
export function ThemeSelector({ value, onChange }: ThemeSelectorProps) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();

  const card = (choice: ThemeChoice, wide: boolean) => {
    const selected = choice === value;
    const name = t(`settings.theme.${choice}`);
    const description = t(`settings.theme.${choice}Description`);
    return (
      <PressableScale
        key={choice}
        onPress={() => onChange(choice)}
        feedback
        scaleTo={0.97}
        accessibilityRole="radio"
        accessibilityLabel={t('settings.theme.optionLabel', {
          name,
          state: t(selected ? 'settings.theme.selected' : 'settings.theme.notSelected'),
        })}
        accessibilityHint={description}
        accessibilityState={{ selected }}
        style={[styles.themeCard, wide ? styles.wide : styles.half2]}
      >
        <View
          style={[
            styles.ring,
            { borderColor: selected ? colors.primary : 'transparent' },
          ]}
        >
          {choice === 'system' ? (
            <SystemPreview language={language} />
          ) : choice === 'festival' ? (
            <ThemePreview theme={festivalPreviewTheme()} language={language} />
          ) : (
            <ThemePreview theme={themes[choice]} language={language} />
          )}
          {selected ? (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <Check size={14} color={colors.onPrimary} strokeWidth={3} />
            </View>
          ) : null}
        </View>
        <View style={styles.themeText}>
          <AppText variant="body" weight="semibold">
            {name}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={2}>
            {description}
          </AppText>
        </View>
      </PressableScale>
    );
  };

  const festivalIds: readonly ThemeChoice[] = FESTIVAL_THEME_IDS;
  const base = THEME_CHOICES.filter((c) => c !== 'system' && c !== 'festival' && !festivalIds.includes(c));
  return (
    <View style={styles.themeList} accessibilityRole="radiogroup">
      {card('system', true)}
      {card('festival', true)}
      <View style={styles.grid}>{base.map((c) => card(c, false))}</View>
      <AppText variant="subtitle" accessibilityRole="header">
        {t('settings.theme.festivalSection')}
      </AppText>
      <View style={styles.grid}>{FESTIVAL_THEME_IDS.map((c) => card(c, false))}</View>
    </View>
  );
}

interface LanguageSelectorProps {
  value: Locale;
  onChange: (value: Locale) => void;
}

/**
 * Compact language choice. Each option is written in its own language and script (Devanagari for
 * Hindi) with a natural one-line description, so the choice is clear before anything changes.
 */
export function LanguageSelector({ value, onChange }: LanguageSelectorProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={[styles.langGroup, { backgroundColor: colors.card }]} accessibilityRole="radiogroup">
      {LOCALES.map((locale, index) => {
        const selected = locale === value;
        const name = LANGUAGE_NATIVE_NAMES[locale];
        const description = LANGUAGE_DESCRIPTIONS[locale];
        // each option uses the font of its own script, whatever language the app is in right now
        const family = locale; // each row uses the font of its own script
        return (
          <View key={locale}>
            <PressableScale
              onPress={() => onChange(locale)}
              feedback
              scaleTo={0.99}
              accessibilityRole="radio"
              accessibilityLabel={t('settings.language.optionLabel', {
                name,
                state: t(selected ? 'settings.theme.selected' : 'settings.theme.notSelected'),
              })}
              accessibilityHint={description}
              accessibilityState={{ selected }}
              style={[styles.langRow, selected && { backgroundColor: colors.primarySoft }]}
            >
              <View style={styles.langText}>
                <Text
                  allowFontScaling={false}
                  style={{
                    color: colors.text,
                    fontFamily: fontFamilyFor(family, 'bold'),
                    fontSize: 20,
                    lineHeight: 30,
                  }}
                >
                  {name}
                </Text>
                <Text
                  allowFontScaling={false}
                  style={{
                    color: colors.textSecondary,
                    fontFamily: fontFamilyFor(family, 'regular'),
                    fontSize: 13,
                    lineHeight: 20,
                  }}
                >
                  {description}
                </Text>
              </View>
              {selected ? (
                <View style={[styles.langCheck, { backgroundColor: colors.primary }]}>
                  <Check size={16} color={colors.onPrimary} strokeWidth={3} />
                </View>
              ) : (
                <View style={[styles.langCheck, { borderColor: colors.border, borderWidth: 1.5 }]} />
              )}
            </PressableScale>
            {index < LOCALES.length - 1 ? (
              <View style={[styles.langSep, { backgroundColor: colors.separator }]} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  themeList: { gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  themeCard: { gap: spacing.sm },
  wide: { width: '100%' },
  half2: { width: '47.5%', flexGrow: 1 },
  themeText: { gap: 2, paddingHorizontal: spacing.xs },
  ring: { borderRadius: radius.xl + 3, borderWidth: 2.5, padding: 2 },
  badge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: {
    height: PREVIEW_HEIGHT,
    borderRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  previewDot: { width: 10, height: 10, borderRadius: 5 },
  previewCard: { marginHorizontal: 12, borderRadius: 12, padding: 10, gap: 5 },
  previewLine: { height: 4, borderRadius: 2, width: '82%' },
  previewShort: { width: '50%' },
  previewChip: { height: 10, width: 38, borderRadius: 5, marginTop: 2 },
  previewButton: {
    marginHorizontal: 12,
    height: 24,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewButtonLabel: { height: 4, width: '34%', borderRadius: 2 },
  previewNav: {
    height: 30,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  previewNavPill: {
    width: 28,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewNavIcon: { width: 8, height: 8, borderRadius: 4 },
  previewNavCentre: { width: 18, height: 18, borderRadius: 9, marginTop: -8 },
  systemPreview: { flexDirection: 'row' },
  half: { width: '50%', height: PREVIEW_HEIGHT, overflow: 'hidden' },
  halfInner: { width: '200%', height: PREVIEW_HEIGHT },
  halfInnerRight: { marginLeft: '-100%' },
  langGroup: { borderRadius: radius.xl, overflow: 'hidden' },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 68,
  },
  langText: { flex: 1 },
  langCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langSep: { height: StyleSheet.hairlineWidth, marginHorizontal: spacing.lg },
});
