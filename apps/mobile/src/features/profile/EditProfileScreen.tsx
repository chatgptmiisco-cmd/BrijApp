import { useFocusEffect, useRouter } from 'expo-router';
import { Camera, Lock, Trash2, UserPen } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { LoadingOverlay } from '@/components/BrijLoader';
import { GhostButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { FormInput } from '@/components/FormInput';
import { useToast } from '@/components/Toast';
import { cloudClientFor } from '@/core/sync/cloud-sync';
import { accountProfile, MAX_NAME_LENGTH, type AccountProfile } from '@/core/identity/account-profile';
import { formatIndianMobile } from '@/features/auth/auth-logic';
import { useIdentityStore } from '@/stores/identity-store';
import { useTheme } from '@/theme/ThemeProvider';
import { avatarAvailable, avatarUri, pickAvatar, removeAvatar, restoreAvatarFromCloud } from './avatar-service';

/** Best effort: the name is also kept in the person's own account row. */
async function saveNameToAccount(ownerId: string, name: string): Promise<void> {
  try {
    const client = await cloudClientFor(ownerId);
    await client?.from('profiles').update({ display_name: name.slice(0, 80) }).eq('id', ownerId);
  } catch {
    /* the name is saved on this phone either way */
  }
}

/** Edit the name and picture. Both stay on this phone; the phone number is shown but cannot be changed here. */
export function EditProfileScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!ownerId) return;
      void accountProfile
        .load(ownerId)
        .then(async (p) => {
          setProfile(p);
          setName((current) => (current === '' ? (p.name ?? '') : current));
          // Reinstall or a new phone: no local photo file yet, but the account may have one saved.
          if (signedIn && !p.photo) {
            const restored = await restoreAvatarFromCloud(ownerId).catch(() => null);
            if (restored) setProfile((cur) => (cur ? { ...cur, photo: restored } : cur));
          }
        })
        .catch(() => undefined);
    }, [ownerId, signedIn]),
  );

  const phone = profile?.phone ?? null;
  const shownPhone = phone?.startsWith('+91') ? `+91 ${formatIndianMobile(phone.slice(3))}` : phone;
  const photo = ownerId ? avatarUri(ownerId, profile?.photo ?? null) : null;

  const changePhoto = async () => {
    if (!ownerId) return;
    if (!avatarAvailable()) {
      toast.show(t('profile.photoUnavailable'), 'error');
      return;
    }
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
      router.back();
    } catch {
      toast.show(t('profile.saveFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AppScreen edges={['top', 'bottom']} gap={spacing.lg}>
        <AppHeader title={t('profile.editProfile')} icon={UserPen} />

        <View style={styles.avatarBlock}>
          <Avatar size={128} uri={photo} seed={ownerId ?? 'brij'} />
          <View style={styles.photoActions}>
            <SecondaryButton
              size="sm"
              label={t('profile.changePhoto')}
              icon={<Camera size={18} color={colors.primary} strokeWidth={2} />}
              onPress={() => void changePhoto()}
            />
            {profile?.photo ? (
              <GhostButton
                label={t('profile.removePhoto')}
                icon={<Trash2 size={18} color={colors.primary} strokeWidth={2} />}
                onPress={() => void dropPhoto()}
              />
            ) : null}
          </View>
        </View>

        <FormInput
          label={t('profile.nameLabel')}
          value={name}
          onChangeText={setName}
          maxLength={MAX_NAME_LENGTH}
          placeholder={t('profile.namePh')}
          error={error}
        />

        <View style={styles.field}>
          <AppText variant="small" weight="semibold">
            {t('profile.phoneLabel')}
          </AppText>
          <View style={[styles.readonly, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
            <Lock size={18} color={colors.textSecondary} strokeWidth={2} />
            <AppText variant="body" color="textSecondary" style={styles.readonlyText}>
              {shownPhone ?? '—'}
            </AppText>
          </View>
          <AppText variant="small" color="textSecondary">
            {t('profile.phoneNote')}
          </AppText>
        </View>

        <AppText variant="small" color="textSecondary">
          {t(signedIn ? 'profile.localNoteAccount' : 'profile.localNoteGuest')}
        </AppText>

        <PrimaryButton label={t('profile.save')} onPress={() => void save()} />
      </AppScreen>
      <LoadingOverlay visible={busy} label={t('auth.pleaseWait')} />
    </>
  );
}

const styles = StyleSheet.create({
  avatarBlock: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  photoActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
  field: { gap: spacing.xs },
  readonly: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  readonlyText: { flex: 1 },
});
