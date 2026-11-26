import { useRouter } from 'expo-router';
import { ChevronRight, Languages, Palette, ShieldCheck } from 'lucide-react-native';
import { StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TEXT_SCALES, radius, spacing, type TextScale } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { SpiritualCard } from '@/components/Cards';
import { PressableScale } from '@/components/PressableScale';
import { SectionHeader } from '@/components/SectionHeader';
import { LanguageSelector, ThemeSelector } from '@/components/Selectors';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useTheme } from '@/theme/ThemeProvider';

function LinkRow({
  icon: Icon,
  title,
  value,
  onPress,
}: {
  icon: typeof Palette;
  title: string;
  value: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <SpiritualCard onPress={onPress} accessibilityLabel={`${title}, ${value}`}>
      <View style={styles.row}>
        <View style={[styles.iconWrap, { backgroundColor: colors.surface }]}>
          <Icon size={22} color={colors.primary} />
        </View>
        <View style={styles.grow}>
          <AppText weight="semibold">{title}</AppText>
          <AppText variant="small" color="textSecondary">
            {value}
          </AppText>
        </View>
        <ChevronRight size={20} color={colors.textSecondary} />
      </View>
    </SpiritualCard>
  );
}

const SCALE_LABEL_KEY: Record<TextScale, string> = {
  default: 'settings.accessibility.textSizeDefault',
  large: 'settings.accessibility.textSizeLarge',
  extraLarge: 'settings.accessibility.textSizeExtraLarge',
};

export function SettingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const themeChoice = usePreferencesStore((s) => s.themeChoice);
  const language = usePreferencesStore((s) => s.language);
  const textScale = usePreferencesStore((s) => s.textScale);
  const haptics = usePreferencesStore((s) => s.hapticsEnabled);
  const setTextScale = usePreferencesStore((s) => s.setTextScale);
  const setHaptics = usePreferencesStore((s) => s.setHapticsEnabled);

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('settings.title')} back />

      <SectionHeader title={t('settings.appearance')} />
      <View style={styles.list}>
        <LinkRow
          icon={Palette}
          title={t('settings.theme.title')}
          value={t(`settings.theme.${themeChoice}`)}
          onPress={() => router.push('/settings/theme')}
        />
        <LinkRow
          icon={Languages}
          title={t('settings.language.title')}
          value={LANGUAGE_NATIVE_NAMES[language]}
          onPress={() => router.push('/settings/language')}
        />
      </View>

      <View style={styles.gap} />
      <SectionHeader title={t('privacy.title')} />
      <LinkRow
        icon={ShieldCheck}
        title={t('privacy.title')}
        value={t('privacy.rowHint')}
        onPress={() => router.push('/settings/privacy')}
      />

      <View style={styles.gap} />
      <SectionHeader title={t('settings.accessibility.title')} />
      <SpiritualCard>
        <AppText weight="semibold">{t('settings.accessibility.textSize')}</AppText>
        <View style={styles.segments} accessibilityRole="radiogroup">
          {TEXT_SCALES.map((scale) => {
            const selected = scale === textScale;
            return (
              <PressableScale
                key={scale}
                onPress={() => setTextScale(scale)}
                feedback
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={t(SCALE_LABEL_KEY[scale])}
                style={[
                  styles.segment,
                  {
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors.primary : colors.card,
                  },
                ]}
              >
                <AppText
                  variant="small"
                  weight="semibold"
                  color={selected ? 'onPrimary' : 'text'}
                  align="center"
                >
                  {t(SCALE_LABEL_KEY[scale])}
                </AppText>
              </PressableScale>
            );
          })}
        </View>

        <View style={styles.switchRow}>
          <View style={styles.grow}>
            <AppText weight="semibold">{t('settings.accessibility.haptics')}</AppText>
            <AppText variant="small" color="textSecondary">
              {t('settings.accessibility.hapticsHint')}
            </AppText>
          </View>
          <Switch
            value={haptics}
            onValueChange={setHaptics}
            accessibilityLabel={t('settings.accessibility.haptics')}
            trackColor={{ true: colors.primary, false: colors.border }}
            thumbColor={colors.card}
          />
        </View>
        <AppText variant="small" color="textSecondary">
          {t('settings.accessibility.reducedMotion')}
        </AppText>
      </SpiritualCard>
    </AppScreen>
  );
}

export function ThemeScreen() {
  const { t } = useTranslation();
  const value = usePreferencesStore((s) => s.themeChoice);
  const setThemeChoice = usePreferencesStore((s) => s.setThemeChoice);
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('settings.theme.title')} back />
      <AppText color="textSecondary" style={styles.subtitle}>
        {t('settings.theme.subtitle')}
      </AppText>
      <ThemeSelector value={value} onChange={setThemeChoice} />
    </AppScreen>
  );
}

export function LanguageScreen() {
  const { t } = useTranslation();
  const value = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('settings.language.title')} back />
      <AppText color="textSecondary" style={styles.subtitle}>
        {t('settings.language.subtitle')}
      </AppText>
      <LanguageSelector value={value} onChange={setLanguage} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1, gap: 2 },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: spacing.md },
  gap: { height: spacing.xl },
  subtitle: { marginBottom: spacing.lg },
  segments: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md },
  segment: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginVertical: spacing.md,
  },
});
