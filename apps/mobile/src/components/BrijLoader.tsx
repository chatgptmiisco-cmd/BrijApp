import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

const FEATHER = require('../../assets/images/splash-icon.png') as number;
const GOLD = '#D9A441';
const PETAL = '#F2A3B3';

function Sparkle({ u, spark, left, top, style }: { u: number; spark: number; left: number; top: number; style: object }) {
  return (
    <Animated.View style={[{ position: 'absolute', left: left * u - spark / 2, top: top * u - spark / 2, width: spark, height: spark }, style]}>
      <Svg width={spark} height={spark} viewBox="0 0 20 20">
        <Path d="M10 0C11 6 14 9 20 10C14 11 11 14 10 20C9 14 6 11 0 10C6 9 9 6 10 0z" fill={GOLD} />
      </Svg>
    </Animated.View>
  );
}

/**
 * The Mera Brij loader: a peacock-feather disc that sways and glows at the centre, a ring of lotus
 * petals turning slowly around it, a dotted gold ring turning the other way, a maroon-and-gold arc
 * racing round the edge, and small sparkles that twinkle in turn. With reduced motion everything
 * stays still, and it is announced to screen readers as a busy progress indicator.
 */
export function BrijLoader({ size = 64, label }: { size?: number; label?: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { reduced } = useMotion();
  const spin = useSharedValue(0);
  const slow = useSharedValue(0);
  const back = useSharedValue(0);
  const sway = useSharedValue(0);
  const breathe = useSharedValue(0);
  const tw1 = useSharedValue(0);
  const tw2 = useSharedValue(0);
  const tw3 = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      tw1.set(0.8);
      tw2.set(0.8);
      tw3.set(0.8);
      return undefined;
    }
    spin.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1, false));
    slow.set(withRepeat(withTiming(1, { duration: 7000, easing: Easing.linear }), -1, false));
    back.set(withRepeat(withTiming(1, { duration: 9000, easing: Easing.linear }), -1, false));
    sway.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.sin) }),
          withTiming(-1, { duration: 1000, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    breathe.set(withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }), -1, true));
    const twinkle = (v: typeof tw1, delay: number) =>
      v.set(
        withDelay(
          delay,
          withRepeat(
            withSequence(
              withTiming(1, { duration: 500, easing: Easing.out(Easing.quad) }),
              withTiming(0, { duration: 700, easing: Easing.in(Easing.quad) }),
              withTiming(0, { duration: 600 }),
            ),
            -1,
            false,
          ),
        ),
      );
    twinkle(tw1, 0);
    twinkle(tw2, 600);
    twinkle(tw3, 1200);
    return () => {
      [spin, slow, back, sway, breathe, tw1, tw2, tw3].forEach((v) => cancelAnimation(v));
    };
  }, [reduced, spin, slow, back, sway, breathe, tw1, tw2, tw3]);

  const arcStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const petalStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${slow.value * 360}deg` }] }));
  const dotStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${-back.value * 360}deg` }] }));
  const featherStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${8 + sway.value * 8}deg` }, { scale: 1 + breathe.value * 0.04 }] }));
  const discStyle = useAnimatedStyle(() => ({ transform: [{ scale: 0.97 + breathe.value * 0.05 }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.45 + breathe.value * 0.45, transform: [{ scale: 0.92 + breathe.value * 0.14 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: tw1.value, transform: [{ scale: 0.5 + tw1.value * 0.7 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: tw2.value, transform: [{ scale: 0.5 + tw2.value * 0.7 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: tw3.value, transform: [{ scale: 0.5 + tw3.value * 0.7 }] }));

  const u = size / 100; // everything is drawn on a 100-unit grid
  const disc = 50 * u;
  const spark = Math.max(6, 11 * u);
  const circ = 2 * Math.PI * 45;
  const layer = StyleSheet.absoluteFill;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? t('common.loading')}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={[layer, glowStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0.45" stopColor={GOLD} stopOpacity="0.55" />
              <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="50" r="50" fill="url(#halo)" />
        </Svg>
      </Animated.View>

      <Animated.View style={[layer, dotStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="45" stroke={GOLD} strokeWidth="1.2" strokeLinecap="round" fill="none" strokeDasharray="0.1 4.2" />
        </Svg>
      </Animated.View>

      <Animated.View style={[layer, petalStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          {Array.from({ length: 10 }, (_, i) => (
            <Path
              key={i}
              d="M50 15C45 21 45 28 50 34C55 28 55 21 50 15z"
              transform={`rotate(${i * 36} 50 50)`}
              fill={i % 2 === 0 ? colors.primary : PETAL}
              stroke={GOLD}
              strokeWidth="0.7"
            />
          ))}
        </Svg>
      </Animated.View>

      <Animated.View style={[layer, arcStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="48" stroke={colors.primary} strokeWidth="2.4" strokeLinecap="round" fill="none" strokeDasharray={`${circ * 0.34} ${circ * 2}`} transform="rotate(-90 50 50)" />
          <Circle cx="50" cy="50" r="48" stroke={GOLD} strokeWidth="2.4" strokeLinecap="round" fill="none" strokeDasharray={`${circ * 0.1} ${circ * 2}`} strokeDashoffset={-circ * 0.42} transform="rotate(-90 50 50)" />
        </Svg>
      </Animated.View>

      <Animated.View style={discStyle}>
        <LinearGradient
          colors={['#B03348', '#5E1222']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: disc, height: disc, borderRadius: disc / 2, alignItems: 'center', justifyContent: 'center', borderWidth: Math.max(1.5, 2 * u), borderColor: GOLD }}
        >
          <Animated.View style={featherStyle}>
            <Image source={FEATHER} contentFit="contain" style={{ width: disc * 0.8, height: disc * 0.8 }} accessible={false} />
          </Animated.View>
        </LinearGradient>
      </Animated.View>

      <Sparkle u={u} spark={spark} left={90} top={14} style={s1} />
      <Sparkle u={u} spark={spark} left={8} top={30} style={s2} />
      <Sparkle u={u} spark={spark} left={82} top={88} style={s3} />
    </View>
  );
}

/** Small ring-only spinner for buttons and inline use (the same maroon and gold arcs). */
export function BrijSpinner({ size = 22, color, accent }: { size?: number; color?: string; accent?: string }) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const spin = useSharedValue(0);
  useEffect(() => {
    if (reduced) return undefined;
    spin.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(spin);
  }, [reduced, spin]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const stroke = Math.max(2.5, size / 9);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <Animated.View style={[{ width: size, height: size }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color ?? colors.primary} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${c * 0.55} ${c}`} />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={accent ?? GOLD} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${c * 0.12} ${c}`} strokeDashoffset={-c * 0.7} />
      </Svg>
    </Animated.View>
  );
}

/**
 * Blocks the screen while an account action runs (sending a code, checking it, creating an account,
 * logging out). Android back is ignored while it shows, so an action cannot be interrupted half way.
 */
export function LoadingOverlay({ visible, label }: { visible: boolean; label?: string }) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => undefined}>
      <Animated.View
        entering={reduced ? undefined : FadeIn.duration(160)}
        exiting={reduced ? undefined : FadeOut.duration(120)}
        style={[styles.scrim, { backgroundColor: colors.overlay }]}
      >
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <BrijLoader size={72} {...(label ? { label } : {})} />
          {label ? (
            <AppText variant="body" color="textSecondary" align="center">
              {label}
            </AppText>
          ) : null}
        </View>
      </Animated.View>
    </Modal>
  );
}

/** Centred loader for a screen or section that is waiting for content. */
export function LoadingBlock({ label }: { label?: string }) {
  return (
    <View style={styles.block}>
      <BrijLoader size={64} {...(label ? { label } : {})} />
      {label ? (
        <AppText variant="small" color="textSecondary" align="center">
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: {
    minWidth: 160,
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.xl,
  },
  block: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.xl },
});
