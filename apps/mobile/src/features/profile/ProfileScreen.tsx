import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Info, LogIn, LogOut, Settings, ShieldCheck, UserRound } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { LargeTitle } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/Buttons';
import { Art } from '@/components/art/Art';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { accountSession } from '@/core/auth/account-session';
import { useIdentityStore } from '@/stores/identity-store';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { StatusPill } from '@/components/StatusPill';
import { accountProfile, type AccountProfile } from '@/core/identity/account-profile';
import { formatIndianMobile } from '@/features/auth/auth-logic';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

/** Account card: avatar, name (if given at sign-up), the phone number they signed in with, and status. */
function AccountHeader({ profile }: { profile: AccountProfile | null }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const phone = profile?.phone ?? null;
  const shown = phone?.startsWith('+91') ? `+91 ${formatIndianMobile(phone.slice(3))}` : phone;
  return (
    <View style={[styles.header, { backgroundColor: colors.primarySoft }]}>
      <View style={[styles.avatar, { backgroundColor: colors.card }]}>
        <Art name="brandMark" width={44} />
      </View>
      <View style={styles.headerText}>
        {profile?.name ? (
          <AppText variant="title" numberOfLines={1}>
            {profile.name}
          </AppText>
        ) : null}
        {shown ? (
          <AppText variant={profile?.name ? 'small' : 'headline'} color={profile?.name ? 'textSecondary' : 'text'} numberOfLines={1}>
            {shown}
          </AppText>
        ) : null}
        <View style={styles.pillRow}>
          <StatusPill label={t('auth.signedIn')} tone="primary" />
        </View>
      </View>
    </View>
  );
}

export function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const enter = useEntering();
  const { colors } = useTheme();
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  const ownerId = useIdentityStore((s) => s.ownerId);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  useEffect(() => {
    if (!ownerId || !signedIn) return;
    void accountProfile.load(ownerId).then(setProfile).catch(() => undefined);
  }, [ownerId, signedIn]);
  const [confirmOut, setConfirmOut] = useState(false);
  const [outNotice, setOutNotice] = useState<string | null>(null);
  const logOut = async () => {
    setConfirmOut(false);
    try {
      const r = await accountSession.signOut();
      if (r.ok) {
        setOutNotice(null);
        await useIdentityStore.getState().hydrate();
        router.replace('/login' as never);
      } else {
        setOutNotice(t(r.reason === 'journey-open' ? 'auth.logOutBlocked' : 'auth.logOutFailed'));
      }
    } catch {
      setOutNotice(t('auth.logOutFailed'));
    }
  };

  return (
    <>
    <AppScreen>
      <LargeTitle title={t('profile.title')} icon={UserRound} />
      <Animated.View entering={enter(0)}>
        <AccountHeader profile={signedIn ? profile : null} />
      </Animated.View>

      <View style={styles.groups}>
        <Animated.View entering={enter(1)}>
          <ListGroup title={t('ui.profilePreferences')}>
            {signedIn ? null : (
              <ListRow
                icon={LogIn}
                title={t('auth.profileRow')}
                subtitle={t('auth.profileRowHint')}
                onPress={() => router.push('/login' as never)}
              />
            )}
            <ListRow
              icon={Settings}
              title={t('profile.settings')}
              subtitle={t('profile.settingsHint')}
              onPress={() => router.push('/settings')}
            />
            <ListRow
              icon={ShieldCheck}
              title={t('privacy.title')}
              subtitle={t('privacy.rowHint')}
              onPress={() => router.push('/settings/privacy')}
            />
          </ListGroup>
        </Animated.View>

        <Animated.View entering={enter(2)}>
          <ListGroup title={t('ui.profileAbout')}>
            <ListRow
              icon={Info}
              title={t('common.appName')}
              value={t('common.version', { version: Constants.expoConfig?.version ?? '' })}
            />
          </ListGroup>
        </Animated.View>
      </View>
      {signedIn ? (
        <Animated.View entering={enter(3)} style={styles.logout}>
          {outNotice ? (
            <AppText variant="small" color="error" accessibilityLiveRegion="polite">
              {outNotice}
            </AppText>
          ) : null}
          <SecondaryButton
            label={t('auth.logOut')}
            icon={<LogOut size={20} color={colors.primary} strokeWidth={2} />}
            onPress={() => setConfirmOut(true)}
          />
        </Animated.View>
      ) : null}
    </AppScreen>
      <ConfirmationDialog
        visible={confirmOut}
        title={t('auth.logOutTitle')}
        message={t('auth.logOutBody')}
        confirmLabel={t('auth.logOut')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void logOut()}
        onCancel={() => setConfirmOut(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    borderRadius: radius.xl,
    padding: spacing.lg,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, gap: spacing.xs },
  pillRow: { flexDirection: 'row', marginTop: spacing.xs },
  logout: { marginTop: spacing.xl, gap: spacing.sm },
  groups: { gap: spacing.xl, marginTop: spacing.xl },
});
