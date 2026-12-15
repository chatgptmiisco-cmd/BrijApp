import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Flower2, Footprints, Headphones, HeartHandshake, Info, RefreshCw, ShieldCheck, Stamp, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppHeader } from '@/components/AppHeader';
import { AppText } from '@/components/AppText';
import { BrijMark } from '@/components/BrijMark';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { shortUpdateId, type UpdateOutcome } from '@/core/updates/update-logic';
import { checkAndFetchUpdate, currentUpdate, restartToApplyUpdate } from '@/core/updates/update-service';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

const MODULES = [
  { key: 'yatra', icon: Footprints },
  { key: 'shravan', icon: Headphones },
  { key: 'passport', icon: Stamp },
  { key: 'sankalp', icon: Flower2 },
  { key: 'parivar', icon: Users },
  { key: 'seva', icon: HeartHandshake },
] as const;

/** About the app: the logo, the name, what is inside, and how the app treats your information. */
export function AboutScreen() {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const { reduced } = useMotion();
  const router = useRouter();
  const [checked, setChecked] = useState<UpdateOutcome | 'checking' | null>(null);
  const running = currentUpdate();
  const enter = (i: number) => (reduced ? undefined : FadeInDown.delay(80 + i * 70).duration(380));

  return (
    <AppScreen edges={['top', 'bottom']} gap={spacing.xl}>
      <AppHeader title={t('about.title')} icon={Info} />

      <Animated.View entering={enter(0)}>
        <LinearGradient
          colors={theme.gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <BrijMark size={150} />
          <AppText variant="display" display color="onPrimary" align="center" accessibilityRole="header">
            {t('common.appName')}
          </AppText>
          <AppText variant="body" align="center" style={styles.gold}>
            {t('home.greeting')}
          </AppText>
          <AppText variant="small" color="onPrimary" align="center" style={styles.tagline}>
            {t('onboarding.tagline')}
          </AppText>
          <View style={styles.versionPill}>
            <AppText variant="small" color="onPrimary">
              {t('common.version', { version: Constants.expoConfig?.version ?? '' })}
            </AppText>
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.View entering={enter(1)} style={styles.intro}>
        <AppText variant="body" color="textSecondary">
          {t('about.intro')}
        </AppText>
      </Animated.View>

      <Animated.View entering={enter(2)}>
        <ListGroup title={t('about.inside')}>
          {MODULES.map(({ key, icon }) => (
            <ListRow key={key} icon={icon} title={t(`modules.${key}.name`)} subtitle={t(`modules.${key}.tagline`)} />
          ))}
        </ListGroup>
      </Animated.View>

      <Animated.View entering={enter(3)}>
        <ListGroup title={t('updates.title')}>
          <ListRow
            icon={RefreshCw}
            title={t('updates.running')}
            subtitle={
              running.enabled
                ? [running.channel, running.runtimeVersion, running.embedded ? t('updates.builtIn') : `${t('updates.update')} ${shortUpdateId(running.updateId) ?? ''}`].filter(Boolean).join(' · ')
                : t('updates.unavailable')
            }
          />
          {running.enabled ? (
            checked === 'ready' ? (
              <ListRow icon={RefreshCw} title={t('updates.ready')} subtitle={t('updates.restart')} onPress={() => void restartToApplyUpdate()} />
            ) : (
              <ListRow
                icon={RefreshCw}
                title={t('updates.checkNow')}
                subtitle={checked === 'checking' ? t('updates.checking') : checked === 'none' ? t('updates.latest') : checked === 'error' ? t('updates.failed') : undefined}
                onPress={() => {
                  setChecked('checking');
                  void checkAndFetchUpdate().then(setChecked);
                }}
              />
            )
          ) : null}
        </ListGroup>
      </Animated.View>

      <Animated.View entering={enter(4)}>
        <ListGroup title={t('about.privacyTitle')}>
          <ListRow
            icon={ShieldCheck}
            title={t('about.privacyHead')}
            subtitle={t('about.privacyBody')}
            onPress={() => router.push('/settings/privacy' as never)}
          />
        </ListGroup>
      </Animated.View>

      <AppText variant="small" color="textSecondary" align="center" style={{ color: colors.textSecondary }}>
        {t('about.madeFor')}
      </AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.xxl,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    overflow: 'hidden',
  },
  gold: { color: '#F3DDA6', letterSpacing: 3, fontStyle: 'italic' },
  tagline: { opacity: 0.92, paddingHorizontal: spacing.md },
  versionPill: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  intro: { paddingHorizontal: spacing.xs },
});
