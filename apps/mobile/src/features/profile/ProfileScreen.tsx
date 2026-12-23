import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { Camera, Info, Landmark, LogIn, LogOut, Navigation, Settings, Sparkle, UserPen, UserRound } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { LargeTitle } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { LoadingOverlay } from '@/components/BrijLoader';
import { AppText } from '@/components/AppText';
import { BrijMark } from '@/components/BrijMark';
import { SecondaryButton } from '@/components/Buttons';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { accountSession } from '@/core/auth/account-session';
import { useIdentityStore } from '@/stores/identity-store';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Avatar } from '@/components/Avatar';
import { PressableScale } from '@/components/PressableScale';
import { atlasEnabled } from '@/features/atlas/atlas-data';
import { avatarUri, restoreAvatarFromCloud } from './avatar-service';
import { accountProfile, type AccountProfile } from '@/core/identity/account-profile';
import { formatIndianMobile } from '@/features/auth/auth-logic';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

const BANNER_HEIGHT = 92;
const AVATAR_SIZE = 96;

/** Account card: a brand banner behind the picture, name, phone number and an Edit profile button. */
function AccountHeader({ profile, ownerId, onEdit }: { profile: AccountProfile | null; ownerId: string | null; onEdit: () => void }) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const phone = profile?.phone ?? null;
  const shown = phone?.startsWith('+91') ? `+91 ${formatIndianMobile(phone.slice(3))}` : phone;
  const photo = ownerId ? avatarUri(ownerId, profile?.photo ?? null) : null;
  return (
    <View style={[styles.header, { backgroundColor: colors.card }]}>
      <View style={styles.banner}>
        <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={styles.watermark}>
          <BrijMark size={170} />
        </View>
      </View>

      <PressableScale
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={t('profile.changePhoto')}
        style={styles.avatarWrap}
      >
        <Svg width={AVATAR_SIZE + 24} height={AVATAR_SIZE + 24} style={styles.halo}>
          <Circle
            cx={(AVATAR_SIZE + 24) / 2}
            cy={(AVATAR_SIZE + 24) / 2}
            r={(AVATAR_SIZE + 24) / 2 - 2}
            stroke={colors.accent}
            strokeWidth={1.4}
            strokeDasharray="2 7"
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
        <View style={[styles.avatarRing, { borderColor: colors.card }]}>
          <Avatar size={AVATAR_SIZE} uri={photo} seed={ownerId ?? 'brij'} />
        </View>
        <View style={[styles.camera, { backgroundColor: colors.primary, borderColor: colors.card }]}>
          <Camera size={14} color={colors.onPrimary} strokeWidth={2.2} />
        </View>
      </PressableScale>

      <View style={styles.nameRow}>
        {profile?.name ? (
          <AppText variant="title" align="center" numberOfLines={2} style={styles.name}>
            {profile.name}
          </AppText>
        ) : (
          <PressableScale onPress={onEdit} accessibilityRole="button" accessibilityLabel={t('profile.addName')}>
            <AppText variant="title" align="center" color="primary" style={styles.name}>
              {t('profile.addName')}
            </AppText>
          </PressableScale>
        )}
        {profile?.name ? <Sparkle size={14} color={colors.accent} fill={colors.accent} /> : null}
      </View>
      {shown ? (
        <AppText variant="body" color="textSecondary" align="center" numberOfLines={1}>
          {shown}
        </AppText>
      ) : null}

      <View style={styles.divider}>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        <View style={[styles.dividerGem, { backgroundColor: colors.accent }]} />
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      </View>

      <SecondaryButton
        size="sm"
        label={t('profile.editProfile')}
        icon={<UserPen size={18} color={colors.primary} strokeWidth={2} />}
        onPress={onEdit}
      />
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
  useFocusEffect(
    useCallback(() => {
      if (!ownerId || !signedIn) return;
      void accountProfile
        .load(ownerId)
        .then(async (p) => {
          setProfile(p);
          // Reinstall or a new phone: no local photo file yet, but the account may have one saved.
          if (!p.photo) {
            const restored = await restoreAvatarFromCloud(ownerId).catch(() => null);
            if (restored) setProfile((cur) => (cur ? { ...cur, photo: restored } : cur));
          }
        })
        .catch(() => undefined);
    }, [ownerId, signedIn]),
  );
  const [confirmOut, setConfirmOut] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [outNotice, setOutNotice] = useState<string | null>(null);
  const logOut = async () => {
    setConfirmOut(false);
    setLoggingOut(true);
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
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
    <AppScreen>
      <LargeTitle title={t('profile.title')} icon={UserRound} />
      <Animated.View entering={enter(0)}>
        <AccountHeader profile={signedIn ? profile : null} ownerId={ownerId} onEdit={() => router.push('/settings/profile' as never)} />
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
            {signedIn ? (
              <ListRow
                icon={Navigation}
                title={t('presence.rowTitle')}
                subtitle={t('presence.rowHint')}
                onPress={() => router.push('/settings/location-tracking' as never)}
              />
            ) : null}
          </ListGroup>
        </Animated.View>

        <Animated.View entering={enter(2)}>
          <ListGroup title={t('ui.profileAbout')}>
            <ListRow
              icon={Info}
              title={t('common.appName')}
              value={t('common.version', { version: Constants.expoConfig?.version ?? '' })}
              onPress={() => router.push('/settings/about' as never)}
            />
          </ListGroup>
        </Animated.View>

        {atlasEnabled() ? (
          <Animated.View entering={enter(3)}>
            <ListGroup title="Explore">
              <ListRow
                icon={Landmark}
                title="Braj Atlas"
                subtitle="Famous places and the map of Braj"
                onPress={() => router.push('/settings/atlas' as never)}
              />
            </ListGroup>
          </Animated.View>
        ) : null}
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
            style={styles.logoutButton}
          />
        </Animated.View>
      ) : null}
    </AppScreen>
      <LoadingOverlay visible={loggingOut} label={t('auth.loggingOut')} />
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
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.xl,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    overflow: 'hidden',
  },
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: BANNER_HEIGHT,
    overflow: 'hidden',
  },
  watermark: {
    position: 'absolute',
    top: -36,
    right: -36,
    opacity: 0.22,
    transform: [{ rotate: '-12deg' }],
  },
  avatarWrap: {
    marginTop: BANNER_HEIGHT - AVATAR_SIZE / 2 - spacing.lg,
    marginBottom: spacing.xs,
  },
  halo: { position: 'absolute', top: -12, left: -12 },
  avatarRing: { borderWidth: 4, borderRadius: 60, padding: 0 },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { paddingHorizontal: spacing.md },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, width: '60%', marginTop: spacing.xs },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerGem: { width: 6, height: 6, borderRadius: 1, transform: [{ rotate: '45deg' }] },
  logout: { marginTop: spacing.xl, gap: spacing.sm, alignItems: 'center' },
  logoutButton: { alignSelf: 'center', paddingHorizontal: spacing.xl, backgroundColor: 'transparent' },
  groups: { gap: spacing.xl, marginTop: spacing.xl },
});
