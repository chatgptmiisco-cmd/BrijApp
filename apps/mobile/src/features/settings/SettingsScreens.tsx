import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Bell, Languages, Palette, Shapes, ShieldAlert, Vibrate, Volume2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TEXT_SCALES, spacing, type TextScale } from '@mera-braj/design-tokens';
import { AUDIO_LANGUAGE_CHOICES } from '@mera-braj/i18n';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { AppText } from '@/components/AppText';
import { LoadingOverlay } from '@/components/BrijLoader';
import { appIconSupported, readActiveAppIcon } from '@/features/app-icon/app-icon-service';
import type { AppIconId } from '@/features/app-icon/app-icon-catalog';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { useToast } from '@/components/Toast';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { LanguageSelector, ThemeSelector } from '@/components/Selectors';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Toggle } from '@/components/Toggle';
import { accountSession } from '@/core/auth/account-session';
import { identityRepository } from '@/core/identity/identity-repository';
import { deleteAllBhajanFiles } from '@/features/bhajan/bhajan-files';
import { deleteOwnerData } from '@/core/privacy/local-data';
import { deleteAllPhotoFiles } from '@/features/yatra/photo-service';
import { getDatabase } from '@/core/storage/database';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n';
import { useIdentityStore } from '@/stores/identity-store';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useYatraStore } from '@/stores/yatra-store';

const SCALE_LABEL_KEY: Record<TextScale, string> = {
  default: 'settings.accessibility.textSizeDefault',
  large: 'settings.accessibility.textSizeLarge',
  extraLarge: 'settings.accessibility.textSizeExtraLarge',
};

export function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const themeChoice = usePreferencesStore((s) => s.themeChoice);
  const language = usePreferencesStore((s) => s.language);
  const audioLanguage = usePreferencesStore((s) => s.audioLanguage);
  const textScale = usePreferencesStore((s) => s.textScale);
  const haptics = usePreferencesStore((s) => s.hapticsEnabled);
  const setTextScale = usePreferencesStore((s) => s.setTextScale);
  const setHaptics = usePreferencesStore((s) => s.setHapticsEnabled);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  // Shown only on builds that can really change the icon; re-read on return from the gallery.
  const [iconSupported] = useState(appIconSupported);
  const [activeIcon, setActiveIcon] = useState<AppIconId | null>(() => (appIconSupported() ? readActiveAppIcon() : null));
  useFocusEffect(
    useCallback(() => {
      if (iconSupported) setActiveIcon(readActiveAppIcon());
    }, [iconSupported]),
  );

  /** Permanently deletes the cloud account (self only), then clears what this phone holds for it. */
  const deleteAccountNow = async () => {
    setConfirmDeleteAccount(false);
    setDeletingAccount(true);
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
      setDeletingAccount(false);
    }
  };

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('settings.title')} path={t('nav.profile')} trailing={<GuideHelpButton tourId="settings" />} />
      <GuideOffer tourId="settings" />

      <View style={styles.groups}>
        <TourTarget id="settings.appearance">
        <ListGroup title={t('settings.appearance')}>
          <ListRow
            icon={Palette}
            title={t('settings.theme.title')}
            value={t(`settings.theme.${themeChoice}`)}
            onPress={() => router.push('/settings/theme')}
          />
          {iconSupported ? (
            <ListRow
              icon={Shapes}
              title={t('appIcon.row')}
              value={activeIcon ? t(`appIcon.names.${activeIcon}`) : t('appIcon.defaultName')}
              onPress={() => router.push('/settings/app-icon' as never)}
            />
          ) : null}
          <ListRow
            icon={Languages}
            title={t('settings.language.title')}
            value={LANGUAGE_NATIVE_NAMES[language]}
            onPress={() => router.push('/settings/language')}
          />
          <ListRow
            icon={Volume2}
            title={t('ui.audioLanguageTitle')}
            value={audioLanguage === 'app' ? t('ui.audioSameAsApp') : LANGUAGE_NATIVE_NAMES[audioLanguage]}
            onPress={() => router.push('/settings/audio-language')}
          />
        </ListGroup>
        </TourTarget>

        {previewFeaturesEnabled() ? (
          <ListGroup title="Development">
            <ListRow
              title="Content manager"
              subtitle="Add or edit stories, places, groups, events, NGOs and campaigns (this phone only)"
              onPress={() => router.push('/settings/content' as never)}
            />
          </ListGroup>
        ) : null}

        <TourTarget id="settings.notifications">
        <ListGroup title={t('notifications.title')}>
          <ListRow
            icon={Bell}
            title={t('notifications.title')}
            subtitle={t('notifications.rowHint')}
            onPress={() => router.push('/settings/notifications' as never)}
          />
        </ListGroup>
        </TourTarget>

        <TourTarget id="settings.accessibility">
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
        </TourTarget>

        {signedIn ? (
          <ListGroup title={t('account.title')} footer={t('account.deleteHint')}>
            <ListRow
              icon={ShieldAlert}
              title={t('account.delete')}
              destructive
              onPress={() => setConfirmDeleteAccount(true)}
            />
          </ListGroup>
        ) : null}
      </View>

      <ConfirmationDialog
        visible={confirmDeleteAccount}
        title={t('account.deleteTitle')}
        message={t('account.deleteBody')}
        destructive
        confirmLabel={t('account.delete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDeleteAccount(false)}
        onConfirm={() => void deleteAccountNow()}
      />
      <LoadingOverlay visible={deletingAccount} label={t('account.deleting')} />
    </AppScreen>
  );
}

export function ThemeScreen() {
  const { t } = useTranslation();
  const value = usePreferencesStore((s) => s.themeChoice);
  const setThemeChoice = usePreferencesStore((s) => s.setThemeChoice);
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('settings.theme.title')} />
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
      <AppHeader title={t('settings.language.title')} />
      <AppText color="textSecondary" variant="small" style={styles.subtitle}>
        {t('settings.language.subtitle')}
      </AppText>
      <LanguageSelector value={value} onChange={setLanguage} />
    </AppScreen>
  );
}

/** Spoken-story language: chosen separately from the app language (used when Brij Shravan arrives). */
export function AudioLanguageScreen() {
  const { t } = useTranslation();
  const value = usePreferencesStore((s) => s.audioLanguage);
  const setAudioLanguage = usePreferencesStore((s) => s.setAudioLanguage);
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.audioLanguageTitle')} />
      <AppText color="textSecondary" variant="small" style={styles.subtitle}>
        {t('ui.audioLanguageHint')}
      </AppText>
      <ListGroup>
        {AUDIO_LANGUAGE_CHOICES.map((choice) => (
          <ListRow
            key={choice}
            title={choice === 'app' ? t('ui.audioSameAsApp') : LANGUAGE_NATIVE_NAMES[choice]}
            onPress={() => setAudioLanguage(choice)}
            selected={choice === value}
          />
        ))}
      </ListGroup>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  groups: { gap: spacing.xl },
  block: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.lg },
  subtitle: { marginBottom: spacing.lg },
});
