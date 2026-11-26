import { useRouter } from 'expo-router';
import { Footprints, Headphones, Users } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { useTheme } from '@/theme/ThemeProvider';

/** Step 3 — a brief introduction. Three short points, no marketing. */
export default function IntroStep() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const points = [
    {
      icon: Footprints,
      title: t('onboarding.introPoint1Title'),
      body: t('onboarding.introPoint1Body'),
    },
    {
      icon: Headphones,
      title: t('onboarding.introPoint2Title'),
      body: t('onboarding.introPoint2Body'),
    },
    { icon: Users, title: t('onboarding.introPoint3Title'), body: t('onboarding.introPoint3Body') },
  ];
  return (
    <OnboardingFrame
      step={3}
      title={t('onboarding.introTitle')}
      ctaLabel={t('onboarding.next')}
      onCta={() => router.push('/start')}
    >
      <View style={styles.list}>
        {points.map(({ icon: Icon, title, body }) => (
          <View key={title} style={styles.row} accessible accessibilityLabel={`${title}. ${body}`}>
            <View style={[styles.iconWrap, { backgroundColor: colors.surface }]}>
              <Icon size={24} color={colors.primary} />
            </View>
            <View style={styles.text}>
              <AppText weight="semibold">{title}</AppText>
              <AppText color="textSecondary">{body}</AppText>
            </View>
          </View>
        ))}
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xl },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
});
