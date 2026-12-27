import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Bell, BellOff, Check, Info, Languages, MapPinOff, Navigation, Palette, Shapes, ShieldAlert, UserPen, Vibrate, Volume2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FESTIVAL_THEME_IDS, THEME_CHOICES, TEXT_SCALES, localDayKey, resolveTheme, themes, type Theme, type ThemeChoice, type TextScale } from '@mera-braj/design-tokens';
import { AUDIO_LANGUAGE_CHOICES, LOCALES, type Locale } from '@mera-braj/i18n';
import { AppText } from '@/components/AppText';
import { LoadingOverlay } from '@/components/BrijLoader';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { festivalPreviewTheme, SystemPreview, ThemePreview } from '@/components/Selectors';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useToast } from '@/components/Toast';
import { accountSession } from '@/core/auth/account-session';
import { identityRepository } from '@/core/identity/identity-repository';
import { deleteOwnerData } from '@/core/privacy/local-data';
import { getDatabase } from '@/core/storage/database';
import { deleteAllBhajanFiles } from '@/features/bhajan/bhajan-files';
import { deleteAllPhotoFiles } from '@/features/yatra/photo-service';
import { LANGUAGE_DESCRIPTIONS, LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { useIdentityStore } from '@/stores/identity-store';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useYatraStore } from '@/stores/yatra-store';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { Grid } from '@/web/ui/Grid';
import { track } from '@/web/ui/tracking';
import { SettingsGroup, SettingsRow, SettingsWebFrame } from './SettingsWebFrame';

const SCALE_LABEL_KEY: Record<TextScale, string> = {
  default: 'settings.accessibility.textSizeDefault',
  large: 'settings.accessibility.textSizeLarge',
  extraLarge: 'settings.accessibility.textSizeExtraLarge',
};

/* ------------------------------------------------------------------ overview */

/** /settings: current values at a glance, each one a link to its own page; text size; account deletion for signed-in people. */
export function SettingsIndexWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { isWide } = useBreakpoint();
  const themeChoice = usePreferencesStore((s) => s.themeChoice);
  const language = usePreferencesStore((s) => s.language);
  const audioLanguage = usePreferencesStore((s) => s.audioLanguage);
  const textScale = usePreferencesStore((s) => s.textScale);
  const setTextScale = usePreferencesStore((s) => s.setTextScale);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  /** Same sequence as the phone screen: delete the cloud account (self only), then clear what this device holds for it. */
  const deleteAccountNow = async () => {
    setConfirmDelete(false);
    setDeleting(true);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const r = await accountSession.deleteAccount();
      if (!r.ok) {
        toast.show(t(r.reason === 'journey-open' ? 'auth.logOutBlocked' : 'account.deleteFailed'), 'error');
        return;
      }
      try {
        const { db } = await getDatabase();
        await deleteOwnerData(db, owner.id);
        deleteAllPhotoFiles(owner.id);
        deleteAllBhajanFiles(owner.id);
        useYatraStore.getState().reset();
      } catch {
        // The account is already gone server-side; a leftover local cache is cleaned up at next sign-in.
      }
      await useIdentityStore.getState().hydrate();
      router.replace('/login' as never);
      toast.show(t('account.deleted'));
    } catch {
      toast.show(t('account.deleteFailed'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const appearance = (
    <SettingsGroup title={t('settings.appearance')}>
      <SettingsRow icon={Palette} title={t('settings.theme.title')} value={t(`settings.theme.${themeChoice}`)} href="/settings/theme" />
      <SettingsRow icon={Languages} title={t('settings.language.title')} value={LANGUAGE_NATIVE_NAMES[language]} href="/settings/language" />
      <SettingsRow
        icon={Volume2}
        title={t('ui.audioLanguageTitle')}
        value={audioLanguage === 'app' ? t('ui.audioSameAsApp') : LANGUAGE_NATIVE_NAMES[audioLanguage]}
        href="/settings/audio-language"
      />
    </SettingsGroup>
  );
  const you = (
    <SettingsGroup title={t('web.settings.groupYou')}>
      <SettingsRow icon={UserPen} title={t('profile.editProfile')} subtitle={t('web.settings.profileRowHint')} href="/settings/profile" />
      <SettingsRow icon={Bell} title={t('notifications.title')} subtitle={t('web.settings.notInBrowser')} href="/settings/notifications" />
      <SettingsRow icon={Navigation} title={t('presence.title')} subtitle={t('web.settings.notInBrowser')} href="/settings/location-tracking" />
    </SettingsGroup>
  );
  const accessibility = (
    <SettingsGroup title={t('settings.accessibility.title')} hint={t('settings.accessibility.reducedMotion')}>
      <View style={styles.block}>
        <AppText variant="body" weight="semibold">
          {t('settings.accessibility.textSize')}
        </AppText>
        <SegmentedControl
          accessibilityLabel={t('settings.accessibility.textSize')}
          value={textScale}
          onChange={setTextScale}
          options={TEXT_SCALES.map((scale) => ({ value: scale, label: t(SCALE_LABEL_KEY[scale]) }))}
        />
      </View>
      <SettingsRow icon={Vibrate} title={t('settings.accessibility.haptics')} subtitle={t('web.settings.hapticsOff')} />
    </SettingsGroup>
  );
  const about = (
    <SettingsGroup title={t('about.title')}>
      <SettingsRow icon={Info} title={t('common.appName')} subtitle={t('web.settings.aboutRowHint')} href="/settings/about" />
    </SettingsGroup>
  );
  const account = signedIn ? (
    <SettingsGroup title={t('account.title')} hint={t('account.deleteHint')}>
      <SettingsRow icon={ShieldAlert} title={t('account.delete')} destructive onPress={() => setConfirmDelete(true)} />
    </SettingsGroup>
  ) : null;

  return (
    <SettingsWebFrame section="overview" title={t('settings.title')} lead={t('web.settings.overviewLead')}>
      <Reveal>
        {isWide ? (
          <View style={styles.cols}>
            <View style={styles.col}>
              {appearance}
              {you}
            </View>
            <View style={styles.col}>
              {accessibility}
              {about}
              {account}
            </View>
          </View>
        ) : (
          <View style={styles.col}>
            {appearance}
            {you}
            {accessibility}
            {about}
            {account}
          </View>
        )}
      </Reveal>
      <ConfirmationDialog
        visible={confirmDelete}
        title={t('account.deleteTitle')}
        message={t('account.deleteBody')}
        destructive
        confirmLabel={t('account.delete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void deleteAccountNow()}
      />
      <LoadingOverlay visible={deleting} label={t('account.deleting')} />
    </SettingsWebFrame>
  );
}

/* ------------------------------------------------------------------ choice cards (language, audio language) */

interface Choice<K extends string> {
  readonly key: K;
  readonly title: string;
  readonly description?: string;
  /** Script of the title, so each option is written in its own font whatever the app language is. */
  readonly script?: Locale;
}

function ChoiceCards<K extends string>({ label, choices, value, onSelect }: { label: string; choices: readonly Choice<K>[]; value: K; onSelect: (key: K) => void }) {
  const { colors } = useTheme();
  const { isMobile } = useBreakpoint();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Grid columns={isMobile ? 1 : 2} gap={14}>
        {choices.map((choice) => {
          const selected = choice.key === value;
          return (
            <WebPressable
              key={choice.key}
              accessibilityRole="radio"
              accessibilityLabel={choice.description ? `${choice.title}. ${choice.description}` : choice.title}
              accessibilityState={{ checked: selected, selected }}
              onPress={() => onSelect(choice.key)}
              style={({ hovered, focused }) => [
                styles.choice,
                { backgroundColor: selected ? colors.primarySoft : colors.card, borderColor: selected ? colors.primary : colors.separator, borderWidth: selected ? 2 : 1 },
                hovered && !selected && { backgroundColor: colors.surface },
                { transitionProperty: 'background-color, border-color', transitionDuration: '150ms' } as never,
                focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
              ]}
            >
              <View style={styles.flex}>
                <Text
                  allowFontScaling={false}
                  style={{ color: colors.text, fontFamily: fontFamilyFor(choice.script ?? 'en', 'bold'), fontSize: 20, lineHeight: 30 }}
                >
                  {choice.title}
                </Text>
                {choice.description ? (
                  <Text
                    allowFontScaling={false}
                    style={{ color: colors.textSecondary, fontFamily: fontFamilyFor(choice.script ?? 'en', 'regular'), fontSize: 14, lineHeight: 22 }}
                  >
                    {choice.description}
                  </Text>
                ) : null}
              </View>
              <View style={[styles.check, selected ? { backgroundColor: colors.primary } : { borderColor: colors.border, borderWidth: 1.5 }]}>
                {selected ? <Check size={16} color={colors.onPrimary} strokeWidth={3} /> : null}
              </View>
            </WebPressable>
          );
        })}
      </Grid>
    </View>
  );
}

export function LanguageWebScreen() {
  const { t } = useTranslation();
  const value = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const choices = LOCALES.map((locale) => ({ key: locale, title: LANGUAGE_NATIVE_NAMES[locale], description: LANGUAGE_DESCRIPTIONS[locale], script: locale }));
  return (
    <SettingsWebFrame section="language" title={t('settings.language.title')} lead={t('settings.language.subtitle')}>
      <Reveal>
        <ChoiceCards label={t('settings.language.title')} choices={choices} value={value} onSelect={setLanguage} />
      </Reveal>
    </SettingsWebFrame>
  );
}

export function AudioLanguageWebScreen() {
  const { t } = useTranslation();
  const value = usePreferencesStore((s) => s.audioLanguage);
  const setAudioLanguage = usePreferencesStore((s) => s.setAudioLanguage);
  const choices = AUDIO_LANGUAGE_CHOICES.map((choice) => ({
    key: choice,
    title: choice === 'app' ? t('ui.audioSameAsApp') : LANGUAGE_NATIVE_NAMES[choice],
    ...(choice === 'app' ? {} : { script: choice }),
  }));
  return (
    <SettingsWebFrame section="audio" title={t('ui.audioLanguageTitle')} lead={t('ui.audioLanguageHint')}>
      <Reveal>
        <ChoiceCards label={t('ui.audioLanguageTitle')} choices={choices} value={value} onSelect={setAudioLanguage} />
      </Reveal>
    </SettingsWebFrame>
  );
}

/* ------------------------------------------------------------------ theme gallery */

/** The app in miniature, drawn in the colours of the previewed theme (never the active one), so a choice can be judged before applying. */
function ThemeMock({ theme, language }: { theme: Theme; language: Locale }) {
  const { t } = useTranslation();
  const c = theme.colors;
  const font = (w: 'regular' | 'semibold' | 'bold') => fontFamilyFor(language, w);
  return (
    <View style={[styles.mock, { backgroundColor: c.background, borderColor: c.separator }]}>
      <View style={styles.mockBar}>
        <Text allowFontScaling={false} style={{ color: c.text, fontFamily: font('bold'), fontSize: 18, lineHeight: 26 }}>
          {t('common.appName')}
        </Text>
        <View style={[styles.mockDot, { backgroundColor: c.accent }]} />
      </View>
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.mockHero}>
        <Text allowFontScaling={false} style={{ color: c.onPrimary, fontFamily: font('bold'), fontSize: 22, lineHeight: 32 }}>
          {t('home.greeting')}
        </Text>
        <Text allowFontScaling={false} style={{ color: c.onPrimary, fontFamily: font('regular'), fontSize: 13, lineHeight: 20, opacity: 0.92 }}>
          {t('onboarding.tagline')}
        </Text>
      </LinearGradient>
      <View style={[styles.mockCard, { backgroundColor: c.card, borderColor: c.separator }]}>
        <Text allowFontScaling={false} style={{ color: c.text, fontFamily: font('semibold'), fontSize: 15, lineHeight: 22 }}>
          {t('modules.yatra.name')}
        </Text>
        <Text allowFontScaling={false} style={{ color: c.textSecondary, fontFamily: font('regular'), fontSize: 13, lineHeight: 20 }}>
          {t('modules.yatra.tagline')}
        </Text>
        <View style={[styles.mockChip, { backgroundColor: c.accentSoft }]}>
          <Text allowFontScaling={false} style={{ color: c.text, fontFamily: font('semibold'), fontSize: 12, lineHeight: 18 }}>
            {t('modules.shravan.name')}
          </Text>
        </View>
      </View>
      <View style={styles.mockButtons}>
        <View style={[styles.mockButton, { backgroundColor: c.primary }]}>
          <Text allowFontScaling={false} style={{ color: c.onPrimary, fontFamily: font('semibold'), fontSize: 14, lineHeight: 20 }}>
            {t('common.continue')}
          </Text>
        </View>
        <View style={[styles.mockButton, { borderColor: c.primary, borderWidth: 1.5 }]}>
          <Text allowFontScaling={false} style={{ color: c.primary, fontFamily: font('semibold'), fontSize: 14, lineHeight: 20 }}>
            {t('common.cancel')}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** /settings/theme: every theme as a live miniature (applied on choose), with a larger preview of the one you point at. */
export function ThemeWebScreen() {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const { isWide, isMobile } = useBreakpoint();
  const scheme = useColorScheme();
  const value = usePreferencesStore((s) => s.themeChoice);
  const setThemeChoice = usePreferencesStore((s) => s.setThemeChoice);
  const [peek, setPeek] = useState<ThemeChoice | null>(null);
  const shown = peek ?? value;
  const previewTheme = resolveTheme(shown, scheme === 'dark' ? 'dark' : 'light', localDayKey(new Date()));
  const festivalIds: readonly ThemeChoice[] = FESTIVAL_THEME_IDS;
  const base = THEME_CHOICES.filter((c) => !festivalIds.includes(c));

  const card = (choice: ThemeChoice) => {
    const selected = choice === value;
    const name = t(`settings.theme.${choice}`);
    const description = t(`settings.theme.${choice}Description`);
    return (
      <WebPressable
        key={choice}
        accessibilityRole="radio"
        accessibilityLabel={t('settings.theme.optionLabel', { name, state: t(selected ? 'settings.theme.selected' : 'settings.theme.notSelected') })}
        accessibilityHint={description}
        accessibilityState={{ checked: selected, selected }}
        onPress={() => setThemeChoice(choice)}
        onHoverIn={() => setPeek(choice)}
        onHoverOut={() => setPeek(null)}
        onFocus={() => setPeek(choice)}
        onBlur={() => setPeek(null)}
        style={({ hovered, focused }) => [
          styles.themeCard,
          { transform: [{ translateY: hovered ? -3 : 0 }], transitionProperty: 'transform', transitionDuration: '160ms' } as never,
          focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 3, borderRadius: 24 } as never),
        ]}
      >
        <View style={[styles.ring, { borderColor: selected ? colors.primary : 'transparent' }]}>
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
          <AppText variant="caption" color="textSecondary">
            {description}
          </AppText>
        </View>
      </WebPressable>
    );
  };

  const cols = isMobile ? 2 : 3;
  const gallery = (
    <View style={styles.gallery} accessibilityRole="radiogroup" accessibilityLabel={t('settings.theme.title')}>
      <Grid columns={cols} gap={18}>
        {base.map(card)}
      </Grid>
      <AppText display variant="title" color="heading" role="heading" aria-level={2}>
        {t('settings.theme.festivalSection')}
      </AppText>
      <Grid columns={cols} gap={18}>
        {festivalIds.map(card)}
      </Grid>
    </View>
  );

  const previewName = t(`settings.theme.${shown}`);
  const preview = (
    <Panel padding={20} style={[styles.preview, isWide ? ({ position: 'sticky', top: 16 } as never) : null]}>
      <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(1.4) }}>
        {t('web.settings.previewTitle').toUpperCase()}
      </AppText>
      <View accessibilityLiveRegion="polite" style={styles.previewName}>
        <AppText display variant="title" color="heading">
          {previewName}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {peek && peek !== value ? t('web.settings.previewHovering') : t('web.settings.previewCurrent')}
        </AppText>
      </View>
      <ThemeMock theme={previewTheme} language={language} />
      <AppText variant="small" color="textSecondary">
        {t('web.settings.themeHint')}
      </AppText>
    </Panel>
  );

  return (
    <SettingsWebFrame section="theme" title={t('settings.theme.title')} lead={t('settings.theme.subtitle')}>
      {isWide ? (
        <View style={styles.themeRow}>
          <View style={styles.flex}>{gallery}</View>
          <View style={styles.previewCol}>{preview}</View>
        </View>
      ) : (
        <>
          {preview}
          {gallery}
        </>
      )}
    </SettingsWebFrame>
  );
}

/* ------------------------------------------------------------------ honest "not in the browser" pages */

/** /settings/notifications: push and reminders do not exist in a browser, so there is no switch to offer. */
export function NotificationsSettingsWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SettingsWebFrame section="notifications" title={t('notifications.title')}>
      <Reveal>
        <WebEmpty icon={BellOff} title={t('web.settings.notifTitle')} body={t('web.settings.notifBody')} actionLabel={t('web.settings.notifOpenInbox')} onAction={() => router.push('/notifications' as never)} />
      </Reveal>
    </SettingsWebFrame>
  );
}

/** /settings/location-tracking: always-on (background) location is a phone feature. The browser only uses location while a page needs it. */
export function LocationTrackingWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SettingsWebFrame section="location" title={t('presence.title')}>
      <Reveal>
        <WebEmpty icon={MapPinOff} title={t('web.settings.locTitle')} body={t('web.settings.locBody')} actionLabel={t('web.settings.locOpenNearby')} onAction={() => router.push('/nearby' as never)} />
      </Reveal>
      <Panel padding={22} style={styles.note}>
        <AppText variant="subtitle" display color="heading">
          {t('web.settings.locPrivacyTitle')}
        </AppText>
        <AppText color="textSecondary">{t('web.settings.locPrivacyBody')}</AppText>
      </Panel>
    </SettingsWebFrame>
  );
}

/** /settings/app-icon: switching the launcher icon is a phone feature; the page says so instead of showing a gallery that cannot work. */
export function AppIconWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SettingsWebFrame section="overview" title={t('appIcon.row')}>
      <WebEmpty icon={Shapes} title={t('web.settings.iconTitle')} body={t('web.settings.iconBody')} actionLabel={t('web.settings.iconBack')} onAction={() => router.replace('/settings' as never)} />
    </SettingsWebFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  cols: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  col: { flex: 1, minWidth: 0, gap: 20 },
  block: { gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  note: { gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84, padding: 18, borderRadius: 20 },
  check: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  gallery: { gap: 22 },
  themeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  previewCol: { width: 360, flexShrink: 0 },
  preview: { gap: 14 },
  previewName: { gap: 2 },
  themeCard: { gap: 8, borderRadius: 24 },
  themeText: { gap: 2, paddingHorizontal: 4 },
  ring: { borderRadius: 24, borderWidth: 2.5, padding: 2, overflow: 'hidden' },
  badge: { position: 'absolute', top: 10, right: 10, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mock: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 12, overflow: 'hidden' },
  mockBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mockDot: { width: 10, height: 10, borderRadius: 5 },
  mockHero: { borderRadius: 16, padding: 16, gap: 4 },
  mockCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 4, alignItems: 'flex-start' },
  mockChip: { marginTop: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  mockButtons: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  mockButton: { minHeight: 40, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
