import { useRouter } from 'expo-router';
import { Languages, Palette, ShieldCheck, Vibrate } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TEXT_SCALES, spacing, type TextScale } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { LanguageSelector, ThemeSelector } from '@/components/Selectors';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Toggle } from '@/components/Toggle';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { usePreferencesStore } from '@/stores/preferences-store';

const SCALE_LABEL_KEY: Record<TextScale, string> = {
  default: 'settings.accessibility.textSizeDefault',
  large: 'settings.accessibility.textSizeLarge',
  extraLarge: 'settings.accessibility.textSizeExtraLarge',
};

export function SettingsScreen() {
  const { t } = useTranslation();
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

      <View style={styles.groups}>
        <ListGroup title={t('settings.appearance')}>
          <ListRow
            icon={Palette}
            title={t('settings.theme.title')}
            value={t(`settings.theme.${themeChoice}`)}
            onPress={() => router.push('/settings/theme')}
          />
          <ListRow
            icon={Languages}
            title={t('settings.language.title')}
            value={LANGUAGE_NATIVE_NAMES[language]}
            onPress={() => router.push('/settings/language')}
          />
        </ListGroup>

        <ListGroup title={t('privacy.title')}>
          <ListRow
            icon={ShieldCheck}
            title={t('privacy.title')}
            subtitle={t('privacy.rowHint')}
            onPress={() => router.push('/settings/privacy')}
          />
        </ListGroup>

        <ListGroup
          title={t('settings.accessibility.title')}
          footer={t('settings.accessibility.reducedMotion')}
        >
          <View style={styles.block}>
            <AppText variant="body" weight="medium">
              {t('settings.accessibility.textSize')}
            </AppText>
            <SegmentedControl
              accessibilityLabel={t('settings.accessibility.textSize')}
              value={textScale}
              onChange={setTextScale}
              options={TEXT_SCALES.map((scale) => ({
                value: scale,
                label: t(SCALE_LABEL_KEY[scale]),
              }))}
            />
          </View>
          <ListRow
            icon={Vibrate}
            title={t('settings.accessibility.haptics')}
            subtitle={t('settings.accessibility.hapticsHint')}
            trailing={
              <Toggle
                value={haptics}
                onValueChange={setHaptics}
                accessibilityLabel={t('settings.accessibility.haptics')}
              />
            }
          />
        </ListGroup>
      </View>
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
      <AppText color="textSecondary" variant="small" style={styles.subtitle}>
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
      <AppText color="textSecondary" variant="small" style={styles.subtitle}>
        {t('settings.language.subtitle')}
      </AppText>
      <LanguageSelector value={value} onChange={setLanguage} />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  groups: { gap: spacing.xl },
  block: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.lg },
  subtitle: { marginBottom: spacing.lg },
});
