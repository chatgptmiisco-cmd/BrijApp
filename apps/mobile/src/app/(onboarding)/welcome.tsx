import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { HERO_IMAGE } from '@/theme/images';
import { useTheme } from '@/theme/ThemeProvider';

/** Step 1 — brand introduction. */
export default function Welcome() {
  const router = useRouter();
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <Animated.View entering={FadeIn.duration(600)} style={StyleSheet.absoluteFill}>
        <Image
          source={HERO_IMAGE}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          accessible={false}
        />
        <LinearGradient
          colors={[theme.gradients.hero[0], theme.gradients.hero[1]]}
          locations={[0.35, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        <View style={styles.spacer} />
        <Animated.View entering={FadeInDown.delay(250).duration(500)} style={styles.text}>
          <AppText variant="display" color="onHero" accessibilityRole="header">
            {t('common.appName')}
          </AppText>
          <AppText variant="bodyLarge" color="onHero">
            {t('onboarding.tagline')}
          </AppText>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(450).duration(500)}>
          <PrimaryButton label={t('common.continue')} onPress={() => router.push('/language')} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, paddingHorizontal: spacing.xl, gap: spacing.xl },
  spacer: { flex: 1 },
  text: { gap: spacing.sm },
});
