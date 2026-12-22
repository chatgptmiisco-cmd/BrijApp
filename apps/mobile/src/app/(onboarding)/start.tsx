import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/Buttons';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { usePreferencesStore } from '@/stores/preferences-store';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Step 4: begin. There is no guest mode: onboarding ends at Log in or Create account. Finishing onboarding is recorded first, so the
 * account screens open as the first screens of the app itself.
 */
export default function StartStep() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const completeOnboarding = usePreferencesStore((s) => s.completeOnboarding);
  const hero = artwork('homeHero');
  const go = (path: '/login' | '/signup') => {
    completeOnboarding();
    router.replace(path);
  };
  return (
    <OnboardingFrame
      step={4}
      centered
      illustration={
        <View style={[styles.hero, { borderColor: colors.accent, backgroundColor: colors.primarySoft }]} accessible={false}>
          {hero ? <Image source={hero} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} /> : null}
          <LinearGradient colors={['rgba(74,16,25,0)', 'rgba(74,16,25,0.92)']} locations={[0.54, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <AppText variant="subtitle" display italic align="center" style={styles.greeting}>{t('home.greeting')}</AppText>
        </View>
      }
      title={t('onboarding.startTitle')}
      subtitle={t('onboarding.startBody')}
      ctaLabel={t('onboarding.logIn')}
      onCta={() => go('/login')}
      below={
        <>
          <SecondaryButton label={t('onboarding.createAccount')} onPress={() => go('/signup')} />
          <View style={styles.privacy}>
            <Lock size={15} color={colors.textSecondary} />
            <AppText variant="small" color="textSecondary">{t('onboarding.privateRecords')}</AppText>
          </View>
        </>
      }
    >
      {null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  hero: { height: 270, borderRadius: 30, borderWidth: 2.5, overflow: 'hidden', justifyContent: 'flex-end' },
  greeting: { color: '#E6C885', paddingBottom: spacing.lg },
  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
