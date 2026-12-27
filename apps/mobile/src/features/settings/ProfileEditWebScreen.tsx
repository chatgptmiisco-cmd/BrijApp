import { useFocusEffect, useRouter } from 'expo-router';
import { Camera, Lock, Trash2, UserRound } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { LoadingOverlay } from '@/components/BrijLoader';
import { FormInput } from '@/components/FormInput';
import { SkeletonLoader } from '@/components/Progress';
import { useToast } from '@/components/Toast';
import { accountProfile, MAX_NAME_LENGTH, type AccountProfile } from '@/core/identity/account-profile';
import { cloudClientFor } from '@/core/sync/cloud-sync';
import { formatIndianMobile } from '@/features/auth/auth-logic';
import { avatarAvailable, avatarUri, pickAvatar, removeAvatar, restoreAvatarFromCloud } from '@/features/profile/avatar-service';
import { useIdentityStore } from '@/stores/identity-store';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { SettingsWebFrame } from './SettingsWebFrame';

/** Best effort: the name is also kept in the person's own account row (same call as the phone screen). */
async function saveNameToAccount(ownerId: string, name: string): Promise<void> {
  try {
    const client = await cloudClientFor(ownerId);
    await client?.from('profiles').update({ display_name: name.slice(0, 80) }).eq('id', ownerId);
  } catch {
    /* the name is saved in this browser either way */
  }
}

/** /settings/profile: a picture panel beside the name form. Uses the same profile and avatar services as the phone screen. */
export function ProfileEditWebScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { isWide, isMobile } = useBreakpoint();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [canPhoto] = useState(avatarAvailable);

  const load = useCallback(() => {
    if (!ownerId) return;
    setFailed(false);
    void accountProfile
      .load(ownerId)
      .then(async (p) => {
        setProfile(p);
        setName((current) => (current === '' ? (p.name ?? '') : current));
        if (signedIn && !p.photo) {
          const restored = await restoreAvatarFromCloud(ownerId).catch(() => null);
          if (restored) setProfile((cur) => (cur ? { ...cur, photo: restored } : cur));
        }
      })
      .catch(() => setFailed(true));
  }, [ownerId, signedIn]);
  useFocusEffect(load);

  const phone = profile?.phone ?? null;
  const shownPhone = phone?.startsWith('+91') ? `+91 ${formatIndianMobile(phone.slice(3))}` : phone;
  const photo = ownerId ? avatarUri(ownerId, profile?.photo ?? null) : null;

  const changePhoto = async () => {
    if (!ownerId) return;
    setBusy(true);
    try {
      const r = await pickAvatar(ownerId, profile?.photo ?? null);
      if (r.ok) setProfile((p) => (p ? { ...p, photo: r.fileName } : p));
      else if (r.reason !== 'CANCELLED') toast.show(t('profile.photoFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const dropPhoto = async () => {
    if (!ownerId) return;
    setBusy(true);
    try {
      await removeAvatar(ownerId, profile?.photo ?? null);
      setProfile((p) => (p ? { ...p, photo: null } : p));
    } finally {
      setBusy(false);
    }
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/settings' as never));

  const save = async () => {
    if (!ownerId) return;
    const clean = name.trim();
    if (clean.length === 0) {
      setError(t('profile.errName'));
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await accountProfile.setName(ownerId, clean);
      void saveNameToAccount(ownerId, clean);
      toast.show(t('profile.saved'), 'success');
      leave();
    } catch {
      toast.show(t('profile.saveFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (failed) {
    body = <WebEmpty icon={UserRound} title={t('web.settings.profLoadFailed')} body={t('web.settings.profLoadFailedBody')} actionLabel={t('common.retry')} onAction={load} />;
  } else if (!profile) {
    body = (
      <View style={[styles.cols, !isWide && styles.colsStack]}>
        <Panel style={[styles.avatarPanel, isWide ? styles.avatarWide : null]}>
          <SkeletonLoader width={160} height={160} borderRadius={80} />
        </Panel>
        <Panel style={styles.formPanel}>
          <SkeletonLoader height={22} width="40%" />
          <SkeletonLoader height={52} borderRadius={14} />
          <SkeletonLoader height={52} borderRadius={14} />
        </Panel>
      </View>
    );
  } else {
    body = (
      <View style={[styles.cols, !isWide && styles.colsStack]}>
        <Panel style={[styles.avatarPanel, isWide ? styles.avatarWide : null]}>
          <AppText variant="caption" weight="bold" color="textSecondary">
            {t('web.settings.profAvatarTitle').toUpperCase()}
          </AppText>
          <Avatar size={isMobile ? 128 : 160} uri={photo} seed={ownerId ?? 'brij'} />
          {canPhoto ? (
            <View style={styles.photoActions}>
              <WebButton kind="quiet" icon={Camera} label={t('profile.changePhoto')} onPress={() => void changePhoto()} />
              {profile.photo ? <WebButton kind="quiet" icon={Trash2} label={t('profile.removePhoto')} onPress={() => void dropPhoto()} /> : null}
            </View>
          ) : (
            <AppText variant="small" color="textSecondary" align="center">
              {t('web.settings.profPhotoNotice')}
            </AppText>
          )}
        </Panel>
        <Panel style={styles.formPanel}>
          <FormInput label={t('profile.nameLabel')} value={name} onChangeText={setName} maxLength={MAX_NAME_LENGTH} placeholder={t('profile.namePh')} error={error} />
          <View style={styles.field}>
            <AppText variant="small" weight="semibold">
              {t('profile.phoneLabel')}
            </AppText>
            <View style={[styles.readonly, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
              <Lock size={18} color={colors.textSecondary} strokeWidth={2} />
              <AppText variant="body" color="textSecondary" style={styles.flex}>
                {shownPhone ?? '—'}
              </AppText>
            </View>
            <AppText variant="small" color="textSecondary">
              {t('profile.phoneNote')}
            </AppText>
          </View>
          <AppText variant="small" color="textSecondary">
            {t(signedIn ? 'web.settings.profLocalAccount' : 'web.settings.profLocalGuest')}
          </AppText>
          <View style={styles.actions}>
            <WebButton label={t('profile.save')} onPress={() => void save()} disabled={busy} />
            <WebButton kind="quiet" label={t('common.cancel')} onPress={leave} />
          </View>
        </Panel>
      </View>
    );
  }

  return (
    <SettingsWebFrame section="profile" title={t('profile.editProfile')}>
      <Reveal>{body}</Reveal>
      <LoadingOverlay visible={busy} label={t('auth.pleaseWait')} />
    </SettingsWebFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  cols: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  colsStack: { flexDirection: 'column', alignItems: 'stretch' },
  avatarPanel: { alignItems: 'center', gap: 18, paddingVertical: 28 },
  avatarWide: { width: 300, flexShrink: 0 },
  photoActions: { gap: 10, alignItems: 'center' },
  formPanel: { flex: 1, minWidth: 0, gap: 18 },
  field: { gap: 6 },
  readonly: { minHeight: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
