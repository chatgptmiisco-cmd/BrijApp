import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Bug, ChevronRight, Settings, UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { SpiritualCard } from '@/components/Cards';
import { getEnv } from '@/core/config/env';
import { useTheme } from '@/theme/ThemeProvider';

function Row({
  icon: Icon,
  title,
  hint,
  onPress,
}: {
  icon: typeof Settings;
  title: string;
  hint?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <SpiritualCard onPress={onPress} accessibilityLabel={title} accessibilityHint={hint}>
      <View style={styles.row}>
        <View style={[styles.iconWrap, { backgroundColor: colors.surface }]}>
          <Icon size={22} color={colors.primary} />
        </View>
        <View style={styles.rowText}>
          <AppText weight="semibold">{title}</AppText>
          {hint ? (
            <AppText variant="small" color="textSecondary">
              {hint}
            </AppText>
          ) : null}
        </View>
        <ChevronRight size={20} color={colors.textSecondary} />
      </View>
    </SpiritualCard>
  );
}

export function ProfileScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const showDiagnostics = getEnv().appEnv !== 'production';

  return (
    <AppScreen>
      <AppHeader title={t('profile.title')} />

      <SpiritualCard>
        <View style={styles.row}>
          <View style={[styles.avatar, { backgroundColor: colors.surface }]}>
            <UserRound size={30} color={colors.primary} />
          </View>
          <View style={styles.rowText}>
            <AppText weight="semibold">{t('profile.guestTitle')}</AppText>
            <AppText variant="small" color="textSecondary">
              {t('profile.guestBody')}
            </AppText>
          </View>
        </View>
      </SpiritualCard>

      <View style={styles.list}>
        <Row
          icon={Settings}
          title={t('profile.settings')}
          hint={t('profile.settingsHint')}
          onPress={() => router.push('/settings')}
        />
        {showDiagnostics ? (
          <Row
            icon={Bug}
            title="Diagnostics (development)"
            onPress={() => router.push('/settings/diagnostics')}
          />
        ) : null}
      </View>

      <AppText variant="small" color="textSecondary" align="center" style={styles.version}>
        {t('common.appName')} ·{' '}
        {t('common.version', { version: Constants.expoConfig?.version ?? '' })}
      </AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowText: { flex: 1, gap: 2 },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: spacing.md, marginTop: spacing.lg },
  version: { marginTop: spacing.xl },
});
