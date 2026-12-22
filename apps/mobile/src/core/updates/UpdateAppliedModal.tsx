import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { consumeJustAppliedUpdate } from './update-service';

const FEATHER = require('../../../assets/images/splash-icon.png') as number;
const GOLD = '#E6C885';
const AUTO_DISMISS_MS = 6000;

function Sparkle({ left, top, delay }: { left: number; top: number; delay: number }) {
  const { reduced } = useMotion();
  const o = useSharedValue(0);
  const s = useSharedValue(0.6);
  useEffect(() => {
    if (reduced) {
      o.value = 0.8;
      return undefined;
    }
    o.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0.15, { duration: 650 })), -1, false));
    s.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0.6, { duration: 650 })), -1, false));
    return () => {
      cancelAnimation(o);
      cancelAnimation(s);
    };
  }, [reduced, delay, o, s]);
  const style = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: s.value }] }));
  return <Animated.View style={[styles.sparkle, { left: `${left}%`, top: `${top}%` }, style]} />;
}

/**
 * A once-per-applied-update celebration: shown on Home right after the app silently updated itself
 * on the splash screen (owner decision 2026-12-23). Checks a device flag once on mount; shows
 * nothing at all on an ordinary launch. Dismisses on tap or by itself after a few seconds.
 */
export function UpdateAppliedModal() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void consumeJustAppliedUpdate().then((applied) => {
      if (applied && !cancelled) setVisible(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    const id = setTimeout(() => setVisible(false), AUTO_DISMISS_MS);
    return () => clearTimeout(id);
  }, [visible]);

  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent onRequestClose={() => setVisible(false)}>
      <View style={styles.backdrop}>
        <Animated.View entering={FadeIn.duration(260)} style={[styles.card, { backgroundColor: colors.card }]}>
          <LinearGradient colors={['#A12A3D', '#6E1727']} style={styles.disc}>
            <Sparkle left={10} top={12} delay={0} />
            <Sparkle left={82} top={18} delay={220} />
            <Sparkle left={16} top={78} delay={440} />
            <Sparkle left={84} top={72} delay={150} />
            <Image source={FEATHER} contentFit="contain" style={styles.feather} accessible={false} />
          </LinearGradient>
          <AppText variant="title" align="center" style={styles.title}>
            {t('updates.appliedTitle')}
          </AppText>
          <AppText variant="body" color="textSecondary" align="center" style={styles.body}>
            {t('updates.appliedBody')}
          </AppText>
          <PrimaryButton label={t('updates.appliedCta')} onPress={() => setVisible(false)} style={styles.cta} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,8,12,0.55)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 360, borderRadius: radius.xl, alignItems: 'center', paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, gap: spacing.sm },
  disc: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  feather: { width: 52, height: 52 },
  sparkle: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: GOLD },
  title: { marginTop: spacing.xs },
  body: { maxWidth: 280 },
  cta: { marginTop: spacing.md, alignSelf: 'stretch' },
});
