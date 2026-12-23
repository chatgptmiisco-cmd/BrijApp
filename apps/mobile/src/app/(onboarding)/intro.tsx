import { useRouter } from 'expo-router';
import { Footprints, Headphones, Users } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { guideEnabled } from '@/core/config/feature-flags';
import { Hero } from '@/features/onboarding/IntroArt';
import { WelcomeStory } from '@/features/guide/WelcomeStory';
import { useTheme } from '@/theme/ThemeProvider';

/** Step 3: a brief introduction. A painted arch, then three short points, no marketing. */
function LegacyIntro() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const points = [
    { icon: Footprints, title: t('onboarding.introPoint1Title'), body: t('onboarding.introPoint1Body') },
    { icon: Headphones, title: t('onboarding.introPoint2Title'), body: t('onboarding.introPoint2Body') },
    { icon: Users, title: t('onboarding.introPoint3Title'), body: t('onboarding.introPoint3Body') },
  ];
  return (
    <OnboardingFrame
      step={3}
      centered
      illustration={<Hero />}
      title={t('onboarding.introTitle')}
      ctaLabel={t('onboarding.next')}
      onCta={() => router.push('/start')}
      onSkip={() => router.push('/start')}
    >
      <View>
        {points.map(({ icon: Icon, title, body }, index) => (
          <View key={title}>
            <View style={styles.row} accessible accessibilityLabel={`${title}. ${body}`}>
              <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
                <Icon size={26} color={colors.primary} strokeWidth={2} />
              </View>
              <View style={styles.text}>
                <AppText variant="bodyLarge" weight="semibold">{title}</AppText>
                <AppText variant="small" color="textSecondary">{body}</AppText>
              </View>
            </View>
            {index < points.length - 1 ? <View style={[styles.separator, { backgroundColor: colors.separator }]} /> : null}
          </View>
        ))}
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start', paddingVertical: spacing.md },
  iconWrap: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 56 + spacing.lg },
});

/** Step 3. With the guide system on, the welcome stories replace the old intro; otherwise the original screen is kept. */
export default function IntroStep() {
  return guideEnabled() ? <WelcomeStory /> : <LegacyIntro />;
}
