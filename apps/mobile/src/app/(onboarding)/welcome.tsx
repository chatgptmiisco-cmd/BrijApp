import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { Art } from '@/components/art/Art';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

/** Step 1 — brand introduction: a hero on the brand gradient, then a calm sheet with the welcome. */
export default function Welcome() {
  const router = useRouter();
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const enter = useEntering();
  const [width, setWidth] = useState(360);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]} onLayout={onLayout}>
      <View style={styles.hero}>
        <LinearGradient
          colors={theme.gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={styles.hills}>
          <Art name="hills" width={Math.max(width, 360)} onBrand opacity={0.5} />
        </View>
        <Animated.View
          entering={FadeIn.duration(700)}
          style={[styles.center, { paddingTop: insets.top }]}
        >
          <Art name="feather" width={150} />
        </Animated.View>
      </View>
      <View
        style={[
          styles.sheet,
          { backgroundColor: colors.background, paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        <Animated.View entering={enter(1)} style={styles.text}>
          <AppText variant="display" accessibilityRole="header">
            {t('common.appName')}
          </AppText>
          <AppText variant="bodyLarge" color="textSecondary">
            {t('onboarding.tagline')}
          </AppText>
        </Animated.View>
        <Animated.View entering={enter(3)}>
          <PrimaryButton label={t('common.continue')} onPress={() => router.push('/language')} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { flex: 1 },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sheet: {
    marginTop: -radius.xl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    gap: spacing.xl,
  },
  text: { gap: spacing.sm },
});
