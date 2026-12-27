import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Bell, Camera, Flower2, Footprints, Info, Landmark, LogIn, LogOut, MapPin, Navigation, Pencil, Settings, Stamp, type LucideIcon } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { LoadingOverlay } from '@/components/BrijLoader';
import { BrijMark } from '@/components/BrijMark';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { accountProfile, type AccountProfile } from '@/core/identity/account-profile';
import { accountSession } from '@/core/auth/account-session';
import { atlasEnabled } from '@/features/atlas/atlas-data';
import { formatIndianMobile } from '@/features/auth/auth-logic';
import { LinkRow } from '@/features/presence/PresenceWebParts';
import { useIdentityStore } from '@/stores/identity-store';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { WebStat } from '@/web/ui/WebStat';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { avatarUri, restoreAvatarFromCloud } from './avatar-service';
import { compactCount, useHeaderStats } from './ProfileScreen';

const SIDE = 380;
const AVATAR = 104;
const STICKY = { position: 'sticky', top: 24 } as never;

/** The identity card: a brand banner, the picture (a tap opens the editor), the name and the mobile number the person logged in with. */
function IdentityCard({ profile, ownerId, signedIn, onEdit, onLogin }: { profile: AccountProfile | null; ownerId: string | null; signedIn: boolean; onEdit: () => void; onLogin: () => void }) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const phone = profile?.phone ?? null;
  const shown = phone?.startsWith('+91') ? `+91 ${formatIndianMobile(phone.slice(3))}` : phone;
  const photo = ownerId && signedIn ? avatarUri(ownerId, profile?.photo ?? null) : null;
  return (
    <Panel padding={0} style={styles.identity}>
      <View style={styles.banner}>
        <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={styles.watermark}>
          <BrijMark size={190} />
        </View>
      </View>
      <View style={styles.identityBody}>
        <WebPressable
          accessibilityRole="button"
          accessibilityLabel={t(signedIn ? 'profile.changePhoto' : 'auth.profileRow')}
          onPress={signedIn ? onEdit : onLogin}
          style={({ hovered, focused }) => [
            styles.avatarWrap,
            { transform: [{ scale: hovered ? 1.03 : 1 }] },
            { transitionProperty: 'transform', transitionDuration: '160ms' } as never,
            focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 3 } as never),
          ]}
        >
          <View style={[styles.avatarRing, { borderColor: colors.card }]}>
            {photo ? (
              <Avatar size={AVATAR} uri={photo} seed={ownerId ?? 'brij'} />
            ) : (
              <View style={[styles.avatarDefault, { backgroundColor: colors.primary }]}>
                <Image source={artwork('icon.peacock-feather')} contentFit="contain" style={styles.feather} accessible={false} />
              </View>
            )}
          </View>
          {signedIn ? (
            <View style={[styles.camera, { backgroundColor: colors.primary, borderColor: colors.card }]}>
              <Camera size={15} color={colors.onPrimary} strokeWidth={2.2} />
            </View>
          ) : null}
        </WebPressable>
        {signedIn ? (
          <>
            {profile?.name ? (
              <AppText display variant="headline" color="heading" align="center" accessibilityRole="header" {...({ 'aria-level': 1 } as object)}>
                {profile.name}
              </AppText>
            ) : (
              <AppText display variant="headline" color="heading" align="center" accessibilityRole="header" {...({ 'aria-level': 1 } as object)}>
                {t('profile.title')}
              </AppText>
            )}
            {shown ? (
              <AppText variant="body" color="textSecondary" align="center">
                {shown}
              </AppText>
            ) : null}
            <WebButton kind="quiet" icon={Pencil} label={profile?.name ? t('profile.editProfile') : t('profile.addName')} onPress={onEdit} />
          </>
        ) : (
          <>
            <AppText display variant="headline" color="heading" align="center" accessibilityRole="header" {...({ 'aria-level': 1 } as object)}>
              {t('profile.guestTitle')}
            </AppText>
            <AppText variant="body" color="textSecondary" align="center">
              {t('web.profile.guestBody')}
            </AppText>
            <WebButton icon={LogIn} label={t('auth.profileRow')} onPress={onLogin} />
            <AppText variant="small" color="textSecondary" align="center">
              {t('auth.profileRowHint')}
            </AppText>
          </>
        )}
      </View>
    </Panel>
  );
}

function RowGroup({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Panel padding={14} style={styles.group}>
      <AppText variant="caption" weight="bold" style={[styles.groupTitle, { color: colors.accent, letterSpacing: track(2) }]} accessibilityRole="header" {...({ 'aria-level': 2 } as object)}>
        {title.toUpperCase()}
      </AppText>
      {children}
    </Panel>
  );
}

/**
 * The account dashboard: identity card at the left (sticky on desktop), then real counts, quick links to the modules that are
 * switched on, preferences, about and Log out. Everything comes from the phone screen's own stores and helpers.
 */
export function ProfileWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isMobile, isWide } = useBreakpoint();
  const yatraOn = useModuleEnabled('yatra');
  const passportOn = useModuleEnabled('passport');
  const sankalpOn = useModuleEnabled('sankalp');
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
          if (!p.photo) {
            const restored = await restoreAvatarFromCloud(ownerId).catch(() => null);
            if (restored) setProfile((cur) => (cur ? { ...cur, photo: restored } : cur));
          }
        })
        .catch(() => undefined);
    }, [ownerId, signedIn]),
  );
  const stats = useHeaderStats(ownerId, signedIn);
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
  const edit = () => router.push('/settings/profile' as never);
  const login = () => router.push('/login' as never);
  const go = (href: string) => () => router.push(href as never);

  const quick: { key: string; icon: LucideIcon; title: string; sub: string; href: string; on: boolean }[] = [
    { key: 'journeys', icon: Footprints, title: t('yatra.historyCta'), sub: t('modules.yatra.name'), href: '/journey/history', on: yatraOn },
    { key: 'passport', icon: Stamp, title: t('modules.passport.name'), sub: t('ui.shortPassport'), href: '/passport', on: passportOn },
    { key: 'sankalp', icon: Flower2, title: t('modules.sankalp.name'), sub: t('ui.shortSankalp'), href: '/sankalp', on: sankalpOn },
    { key: 'towns', icon: MapPin, title: t('presence.townsTitle'), sub: t('presence.townsRowHint'), href: '/brij-towns', on: true },
    { key: 'notifications', icon: Bell, title: t('notifications.title'), sub: t('web.profile.notificationsHint'), href: '/notifications', on: true },
  ];
  const links = quick.filter((q) => q.on);

  const identity = <IdentityCard profile={signedIn ? profile : null} ownerId={ownerId} signedIn={signedIn} onEdit={edit} onLogin={login} />;
  const account = signedIn ? (
    <Panel padding={20} style={styles.account}>
      <AppText variant="small" color="textSecondary">
        {t('web.profile.deviceNote')}
      </AppText>
      {outNotice ? (
        <AppText variant="small" color="error" accessibilityLiveRegion="polite">
          {outNotice}
        </AppText>
      ) : null}
      <WebButton kind="quiet" icon={LogOut} label={t('auth.logOut')} onPress={() => setConfirmOut(true)} />
    </Panel>
  ) : null;

  const content = (
    <View style={styles.content}>
      {signedIn ? (
        <Reveal>
          <View style={styles.block}>
            <SectionHead kicker={t('profile.title')} title={t('web.profile.yourBrij')} />
            <Grid columns={isMobile ? 1 : 3} gap={isMobile ? 12 : 20}>
              <WebStat icon={Footprints} label={t('profile.statJourneys')} value={compactCount(stats.journeys)} />
              <WebStat icon={Stamp} label={t('profile.statPlaces')} value={compactCount(stats.placesVisited)} />
              <WebStat icon={Flower2} label={t('profile.statNaamJap')} value={compactCount(stats.naamJap)} />
            </Grid>
          </View>
        </Reveal>
      ) : null}

      <View style={styles.block}>
        <SectionHead title={t('web.profile.quickLinks')} />
        <Grid columns={isMobile ? 1 : 2} gap={isMobile ? 4 : 12}>
          {links.map((l) => (
            <Panel key={l.key} padding={6}>
              <LinkRow icon={l.icon} title={l.title} subtitle={l.sub} href={l.href} />
            </Panel>
          ))}
        </Grid>
      </View>

      <View style={styles.block}>
        <RowGroup title={t('ui.profilePreferences')}>
          <LinkRow icon={Settings} title={t('profile.settings')} subtitle={t('profile.settingsHint')} onPress={go('/settings')} />
          {signedIn ? <LinkRow icon={Navigation} title={t('presence.rowTitle')} subtitle={t('web.profile.presenceWeb')} onPress={go('/settings/location-tracking')} /> : null}
        </RowGroup>
        <RowGroup title={t('ui.profileAbout')}>
          <LinkRow icon={Info} title={t('common.appName')} value={t('common.version', { version: Constants.expoConfig?.version ?? '' })} onPress={go('/settings/about')} />
          {atlasEnabled() ? <LinkRow icon={Landmark} title={t('web.profile.atlasTitle')} subtitle={t('web.profile.atlasHint')} onPress={go('/settings/atlas')} /> : null}
        </RowGroup>
      </View>
      {!isWide ? account : null}
    </View>
  );

  return (
    <WebPage>
      {isWide ? (
        <View style={styles.split}>
          <View style={[styles.side, STICKY]}>
            {identity}
            {account}
          </View>
          <View style={styles.main}>{content}</View>
        </View>
      ) : (
        <View style={styles.stack}>
          {identity}
          {content}
        </View>
      )}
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
    </WebPage>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: 32 },
  side: { width: SIDE, flexShrink: 0, gap: 20 },
  main: { flex: 1, minWidth: 0 },
  stack: { gap: 28 },
  content: { gap: 40, minWidth: 0 },
  block: { gap: 20 },
  identity: { overflow: 'hidden' },
  banner: { height: 128, overflow: 'hidden' },
  watermark: { position: 'absolute', top: -50, right: -30, opacity: 0.2, transform: [{ rotate: '-12deg' }] },
  identityBody: { alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 28, marginTop: -(AVATAR / 2 + 4) },
  avatarWrap: { borderRadius: 999, cursor: 'pointer' as never },
  avatarRing: { borderWidth: 4, borderRadius: 999 },
  avatarDefault: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  feather: { width: AVATAR * 0.6, height: AVATAR * 0.6 },
  camera: { position: 'absolute', right: 2, bottom: 4, width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  group: { gap: 4 },
  groupTitle: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4 },
  account: { gap: 12, alignItems: 'flex-start' },
});
