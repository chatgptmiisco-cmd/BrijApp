import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { Art } from '@/components/art/Art';
import { ProgressDots } from '@/features/onboarding/OnboardingFrame';
import { artwork } from '@/theme/artwork';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { useGateSplit } from '@/web/ui/gate-context';

const GOLD = '#E6C885';

/** A thin gold line, a small diamond and another line: the ornament above the name. */
function Ornament({ color }: { color: string }) {
  return (
    <View style={styles.orn} accessible={false}>
      <View style={[styles.ornLine, { backgroundColor: color }]} />
      <View style={[styles.diamond, { backgroundColor: color }]} />
      <View style={[styles.ornLine, { backgroundColor: color }]} />
    </View>
  );
}

/** Step 1: the painted picture with the peacock feather in a gold-ringed disc, and below it the ivory sheet with the welcome. */
export default function Welcome() {
  const router = useRouter();
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const enter = useEntering();
  const hero = artwork('homeHero');
  const feather = artwork('icon.peacock-feather');
  const deep = theme.gradients.brand[1];
  const split = useGateSplit();

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }, split && styles.splitFill]}>
      {split ? null : (
      <View style={styles.hero}>
        <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {hero ? <Image source={hero} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} /> : null}
        <LinearGradient colors={[withAlpha(deep, 0), withAlpha(deep, 0.55)]} locations={[0.55, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <Animated.View entering={FadeIn.duration(700)} style={[styles.center, { paddingTop: insets.top }]} pointerEvents="none">
          <View style={[styles.ring, styles.ring4]} />
          <View style={[styles.ring, styles.ring3]} />
          <View style={[styles.ring, styles.ring2]} />
          <View style={[styles.disc, { borderColor: GOLD }]}>
            <LinearGradient colors={['#A12A3D', '#6E1727']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            {feather ? <Image source={feather} contentFit="contain" style={styles.feather} accessible={false} /> : <Art name="feather" width={64} />}
          </View>
        </Animated.View>
      </View>
      )}
      <View style={[styles.sheet, split && styles.sheetSplit, { backgroundColor: colors.background, paddingBottom: insets.bottom + spacing.lg }]}>
        <Animated.View entering={enter(1)} style={styles.text}>
          <Ornament color={colors.accent} />
          <AppText variant="display" display align="center" accessibilityRole="header">
            {t('common.appName')}
          </AppText>
          <AppText variant="subtitle" display italic align="center" color="primary">
            {t('home.greeting')}
          </AppText>
          <AppText variant="bodyLarge" color="textSecondary" align="center">
            {t('onboarding.tagline')}
          </AppText>
        </Animated.View>
        <Animated.View entering={enter(3)} style={styles.action}>
          <PrimaryButton label={t('common.continue')} onPress={() => router.push('/language')} />
          <ProgressDots step={1} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { flex: 1 },
  splitFill: { justifyContent: 'center' },
  sheetSplit: { marginTop: 0, borderRadius: 0, paddingHorizontal: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderRadius: 999, borderWidth: 1, borderColor: 'rgba(230,200,133,0.3)' },
  ring2: { width: 208, height: 208, borderStyle: 'dashed' },
  ring3: { width: 276, height: 276, borderColor: 'rgba(230,200,133,0.18)' },
  ring4: { width: 352, height: 352, borderStyle: 'dotted', borderColor: 'rgba(230,200,133,0.22)' },
  disc: { width: 112, height: 112, borderRadius: 56, borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  feather: { width: 70, height: 70, transform: [{ rotate: '8deg' }] },
  sheet: {
    marginTop: -radius.xl,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    gap: spacing.xl,
  },
  text: { gap: spacing.sm, alignItems: 'center', width: '100%', maxWidth: 560, alignSelf: 'center' },
  action: { gap: spacing.lg, alignItems: 'stretch', width: '100%', maxWidth: 560, alignSelf: 'center' },
  orn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: spacing.xs },
  ornLine: { width: 44, height: 1 },
  diamond: { width: 8, height: 8, transform: [{ rotate: '45deg' }] },
});
