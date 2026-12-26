import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { ArrowLeft, Camera, Crown, Info, Landmark, LogIn, LogOut, Navigation, Pencil, Settings, Star } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { elevation, mix, radius, screenPadding, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { LoadingOverlay } from '@/components/BrijLoader';
import { AppText } from '@/components/AppText';
import { BrijMark } from '@/components/BrijMark';
import { SecondaryButton } from '@/components/Buttons';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { accountSession } from '@/core/auth/account-session';
import { useIdentityStore } from '@/stores/identity-store';
import { ListRow, SectionedCard } from '@/components/ListGroup';
import { Avatar } from '@/components/Avatar';
import { PressableScale } from '@/components/PressableScale';
import { atlasEnabled } from '@/features/atlas/atlas-data';
import { avatarUri, restoreAvatarFromCloud } from './avatar-service';
import { accountProfile, type AccountProfile } from '@/core/identity/account-profile';
import { formatIndianMobile } from '@/features/auth/auth-logic';
import { listVisits } from '@/features/passport/visits-sql';
import { sankalpRepository } from '@/features/sankalp/sankalp-repository';
import { getDatabase } from '@/core/storage/database';
import { useYatraStore } from '@/stores/yatra-store';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { artwork } from '@/theme/artwork';

/**
 * Stretches its child to the true screen width, whatever padding its parent applies — measured at
 * runtime (onLayout) rather than assumed from a constant, so it cannot drift out of sync with it.
 */
function EdgeToEdge({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { width } = useWindowDimensions();
  const [inset, setInset] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const x = e.nativeEvent.layout.x;
    if (x !== inset) setInset(x);
  };
  return (
    <View onLayout={onLayout} style={[style, { width, marginLeft: -inset }]}>
      {children}
    </View>
  );
}

function cardShadow(color: string) {
  const e = elevation.raised;
  return Platform.select({
    ios: {
      shadowColor: color,
      shadowOpacity: e.shadowOpacity,
      shadowRadius: e.shadowRadius,
      shadowOffset: { width: 0, height: e.shadowOffsetY },
    },
    default: { elevation: e.elevation, shadowColor: color },
  });
}

/** Short count for a large number, e.g. 2400 -> "2.4k". Left as-is below 1000. */
function compactCount(n: number): string {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n % 1000 >= 100 ? 1 : 0)}k`;
}

interface HeaderStats {
  readonly journeys: number;
  readonly placesVisited: number;
  readonly naamJap: number;
}

/** Real counts only: journeys saved, distinct places visited, and lifetime naam jap chants. */
function useHeaderStats(ownerId: string | null, signedIn: boolean): HeaderStats {
  const journeys = useYatraStore((s) => s.stats.savedCount);
  const refreshYatra = useYatraStore((s) => s.refresh);
  const [placesVisited, setPlacesVisited] = useState(0);
  const [naamJap, setNaamJap] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!ownerId || !signedIn) return;
      void refreshYatra();
      void (async () => {
        try {
          const { db } = await getDatabase();
          const visits = await listVisits(db, ownerId, 500);
          setPlacesVisited(new Set(visits.map((v) => v.placeId).filter((id): id is string => id !== null)).size);
          const goals = await sankalpRepository.listGoals(ownerId);
          const totals = await Promise.all(
            goals.filter((g) => g.isJap).map((g) => sankalpRepository.lifetimeTotal(ownerId, g.id)),
          );
          setNaamJap(totals.reduce((sum, v) => sum + v, 0));
        } catch {
          // Leave at 0; the header stats are a quiet extra, not a page the person depends on.
        }
      })();
    }, [ownerId, signedIn, refreshYatra]),
  );

  return { journeys, placesVisited, naamJap };
}

const BANNER_HEIGHT = 112;
const AVATAR_SIZE = 96;

/** A small 4-point sparkle accent, decorative only. */
function SparkleDot({ style, size = 10, color }: { style: object; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" style={style}>
      <Path d="M10 0C11 6 14 9 20 10C14 11 11 14 10 20C9 14 6 11 0 10C6 9 9 6 10 0z" fill={color} />
    </Svg>
  );
}

/** Account card: a brand banner behind the picture, name, phone number, stats and an Edit profile button. */
/** The sticky bar pinned to the top while the page scrolls: back, page title, edit. */
function ProfileTopBar({ onBack, onEdit }: { onBack: () => void; onEdit: () => void }) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const glassButton = [styles.bannerEdit, { backgroundColor: withAlpha(colors.onHero, 0.12), borderColor: withAlpha(colors.onHero, 0.3) }];
  return (
    <EdgeToEdge style={styles.topBar}>
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.bannerHeader}>
        <PressableScale
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={glassButton}
        >
          <ArrowLeft size={16} color={colors.onHero} strokeWidth={2.2} />
        </PressableScale>
        <AppText variant="title" color="onHero" align="center" accessibilityRole="header" style={styles.bannerTitle}>
          {t('profile.title')}
        </AppText>
        <PressableScale
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={t('profile.editProfile')}
          style={glassButton}
        >
          <Pencil size={16} color={colors.onHero} strokeWidth={2.2} />
        </PressableScale>
      </View>
    </EdgeToEdge>
  );
}

function AccountHeader({
  profile,
  ownerId,
  stats,
  onEdit,
}: {
  profile: AccountProfile | null;
  ownerId: string | null;
  stats: HeaderStats | null;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const phone = profile?.phone ?? null;
  const shown = phone?.startsWith('+91') ? `+91 ${formatIndianMobile(phone.slice(3))}` : phone;
  const photo = ownerId ? avatarUri(ownerId, profile?.photo ?? null) : null;
  return (
    <View style={styles.header}>
      <EdgeToEdge style={styles.banner}>
        <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={styles.watermark}>
          <BrijMark size={170} />
        </View>
      </EdgeToEdge>

      <View style={[styles.cardShadowWrap, cardShadow(colors.primary)]}>
      <LinearGradient
        colors={[mix(colors.card, colors.primary, 0.12), mix(colors.card, colors.primary, 0.3)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.3, y: 1 }}
        style={styles.card}
      >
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
        <SparkleDot style={styles.sparkleA} size={11} color={colors.accent} />
        <SparkleDot style={styles.sparkleB} size={8} color={colors.accent} />
        <SparkleDot style={styles.sparkleC} size={8} color={colors.accent} />
        <View style={[styles.avatarRing, { borderColor: colors.card }]}>
          {photo ? (
            <Avatar size={AVATAR_SIZE} uri={photo} seed={ownerId ?? 'brij'} />
          ) : (
            <View style={[styles.avatarDefault, { backgroundColor: colors.primary }]}>
              <Image
                source={artwork('icon.peacock-feather')}
                contentFit="contain"
                style={styles.avatarFeather}
                accessible={false}
              />
            </View>
          )}
        </View>
        <View style={[styles.camera, { backgroundColor: colors.primary, borderColor: colors.card }]}>
          <Camera size={14} color={colors.onPrimary} strokeWidth={2.2} />
        </View>
        <View style={[styles.crown, { backgroundColor: colors.accent, borderColor: colors.card }]}>
          <Crown size={12} color={colors.text} strokeWidth={2.4} fill={colors.accent} />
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
        {profile?.name ? <Star size={14} color={colors.accent} fill={colors.accent} /> : null}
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

      {stats ? (
        <View style={[styles.statsRow, { backgroundColor: colors.primarySoft }]}>
          <View style={styles.statCell}>
            <AppText variant="subtitle" align="center">{compactCount(stats.journeys)}</AppText>
            <AppText variant="caption" color="textSecondary" align="center">{t('profile.statJourneys')}</AppText>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statCell}>
            <AppText variant="subtitle" align="center">{compactCount(stats.placesVisited)}</AppText>
            <AppText variant="caption" color="textSecondary" align="center">{t('profile.statPlaces')}</AppText>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statCell}>
            <AppText variant="subtitle" align="center">{compactCount(stats.naamJap)}</AppText>
            <AppText variant="caption" color="textSecondary" align="center">{t('profile.statNaamJap')}</AppText>
          </View>
        </View>
      ) : null}
      </LinearGradient>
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

  return (
    <>
    <AppScreen stickyFirst>
      <ProfileTopBar
        onBack={() => (router.canGoBack() ? router.back() : router.push('/home' as never))}
        onEdit={() => router.push('/settings/profile' as never)}
      />
      <Animated.View entering={enter(0)}>
        <AccountHeader
          profile={signedIn ? profile : null}
          ownerId={ownerId}
          stats={signedIn ? stats : null}
          onEdit={() => router.push('/settings/profile' as never)}
        />
      </Animated.View>

      <View style={styles.groups}>
        <Animated.View entering={enter(1)}>
          <SectionedCard
            sections={[
              {
                title: t('ui.profilePreferences'),
                rows: [
                  signedIn ? null : (
                    <ListRow
                      key="login"
                      icon={LogIn}
                      iconBackground={false}
                      title={t('auth.profileRow')}
                      subtitle={t('auth.profileRowHint')}
                      onPress={() => router.push('/login' as never)}
                    />
                  ),
                  <ListRow
                    key="settings"
                    icon={Settings}
                    iconBackground={false}
                    title={t('profile.settings')}
                    subtitle={t('profile.settingsHint')}
                    onPress={() => router.push('/settings')}
                  />,
                  signedIn ? (
                    <ListRow
                      key="presence"
                      icon={Navigation}
                      iconBackground={false}
                      title={t('presence.rowTitle')}
                      subtitle={t('presence.rowHint')}
                      onPress={() => router.push('/settings/location-tracking' as never)}
                    />
                  ) : null,
                ],
              },
              {
                title: t('ui.profileAbout'),
                rows: [
                  <ListRow
                    key="about"
                    icon={Info}
                    iconBackground={false}
                    title={t('common.appName')}
                    value={t('common.version', { version: Constants.expoConfig?.version ?? '' })}
                    onPress={() => router.push('/settings/about' as never)}
                  />,
                ],
              },
              atlasEnabled()
                ? {
                    title: 'Explore',
                    rows: [
                      <ListRow
                        key="atlas"
                        icon={Landmark}
                        iconBackground={false}
                        title="Braj Atlas"
                        subtitle="Famous places and the map of Braj"
                        onPress={() => router.push('/settings/atlas' as never)}
                      />,
                    ],
                  }
                : { rows: [] },
            ]}
          />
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

// Half the avatar's full diameter (image + ring), so it straddles the banner/card seam evenly.
const CARD_OVERLAP = Math.round((AVATAR_SIZE + 8) / 2);

const styles = StyleSheet.create({
  header: { alignItems: 'center' },
  banner: {
    paddingHorizontal: screenPadding,
    height: BANNER_HEIGHT,
    overflow: 'hidden',
    justifyContent: 'flex-start',
  },
  topBar: {
    paddingHorizontal: screenPadding,
    overflow: 'hidden',
  },
  watermark: {
    position: 'absolute',
    top: -36,
    right: -36,
    opacity: 0.22,
    transform: [{ rotate: '-12deg' }],
  },
  bannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  bannerTitle: { flex: 1 },
  bannerEdit: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardShadowWrap: {
    width: '100%',
    borderRadius: radius.xl,
    marginTop: -CARD_OVERLAP,
  },
  card: {
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  avatarWrap: {
    marginBottom: spacing.xs,
  },
  halo: { position: 'absolute', top: -12, left: -12 },
  sparkleA: { position: 'absolute', left: -14, top: 8 },
  sparkleB: { position: 'absolute', right: -6, top: -6 },
  sparkleC: { position: 'absolute', left: 2, bottom: -8 },
  avatarRing: { borderWidth: 4, borderRadius: 60, padding: 0 },
  avatarDefault: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarFeather: { width: AVATAR_SIZE * 0.6, height: AVATAR_SIZE * 0.6 },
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
  crown: {
    position: 'absolute',
    right: 0,
    top: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { paddingHorizontal: spacing.md },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, width: '60%', marginTop: spacing.xs },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerGem: { width: 6, height: 6, borderRadius: 1, transform: [{ rotate: '45deg' }] },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  statCell: { flex: 1, gap: 1 },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginVertical: spacing.xs },
  logout: { marginTop: spacing.xl, gap: spacing.sm, alignItems: 'center' },
  logoutButton: { alignSelf: 'center', paddingHorizontal: spacing.xl, backgroundColor: 'transparent' },
  groups: { gap: spacing.xl, marginTop: spacing.xl },
});
