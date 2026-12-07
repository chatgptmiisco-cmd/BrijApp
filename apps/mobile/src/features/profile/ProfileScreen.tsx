import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Bug, Info, LogIn, Settings, ShieldCheck, UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { LargeTitle } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { StatusPill } from '@/components/StatusPill';
import { getEnv } from '@/core/config/env';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

/** Compact account header. Guest today; sign-in arrives with the account features. */
function AccountHeader() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.header, { backgroundColor: colors.primarySoft }]}>
      <View style={[styles.avatar, { backgroundColor: colors.card }]}>
        <Art name="brandMark" width={44} />
      </View>
      <View style={styles.headerText}>
        <StatusPill label={t('profile.guestTitle')} tone="primary" />
        <AppText variant="small" color="textSecondary">
          {t('profile.guestBody')}
        </AppText>
      </View>
    </View>
  );
}

export function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const enter = useEntering();
  const showDiagnostics = getEnv().appEnv !== 'production';

  return (
    <AppScreen>
      <LargeTitle title={t('profile.title')} icon={UserRound} />
      <Animated.View entering={enter(0)}>
        <AccountHeader />
      </Animated.View>

      <View style={styles.groups}>
        <Animated.View entering={enter(1)}>
          <ListGroup title={t('ui.profilePreferences')}>
            <ListRow
              icon={LogIn}
              title={t('auth.profileRow')}
              subtitle={t('auth.profileRowHint')}
              onPress={() => router.push('/login' as never)}
            />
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
            {showDiagnostics ? (
              <ListRow
                icon={Bug}
                title="Diagnostics (development)"
                onPress={() => router.push('/settings/diagnostics')}
              />
            ) : null}
          </ListGroup>
        </Animated.View>
      </View>
    </AppScreen>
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
  headerText: { flex: 1, gap: spacing.sm },
  groups: { gap: spacing.xl, marginTop: spacing.xl },
});
