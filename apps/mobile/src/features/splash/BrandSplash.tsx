import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import {
  checkAndFetchUpdateForSplash,
  markUpdateJustApplied,
  restartToApplyUpdate,
  type SplashUpdateOutcome,
  type SplashUpdateStage,
} from '@/core/updates/update-service';
import { artwork } from '@/theme/artwork';
import { useMotion } from '@/theme/motion';
import { markSplashShown } from './splash-state';

const GOLD = '#E6C885';
const DISC = 112;
/** How long the splash holds at minimum, so it never flashes even with no update to fetch. */
const BASE_HOLD_MS = { full: 2600, reduced: 900 };
/** Hard ceiling on the splash-time update check (owner decision 2026-12-23): past this, give up and
 * let the quiet background check (`useAppUpdate`/`UpdateBanner`) pick it up later instead. */
const UPDATE_TIMEOUT_MS = 6000;
/** Brief moment the "Updating…" label is shown at 100% before the app restarts onto the new code. */
const APPLYING_HOLD_MS = 700;

type SplashProgress = SplashUpdateStage | 'applying' | null;
const STAGE_FRACTION: Record<Exclude<SplashProgress, null>, number> = {
  checking: 0.22,
  downloading: 0.68,
  applying: 1,
};

/**
 * A staged, honestly-labelled progress fill (not literal byte progress — expo-updates does not
 * report that — but real stages, each only entered when the matching network call has actually
 * started), with a soft diagonal shimmer sweeping across it for a bit of polish.
 */
function UpdateProgress({ stage, label }: { stage: Exclude<SplashProgress, null>; label: string }) {
  const { reduced } = useMotion();
  const fill = useSharedValue(0);
  const sweep = useSharedValue(-1);

  useEffect(() => {
    fill.value = withTiming(STAGE_FRACTION[stage], { duration: 500, easing: Easing.out(Easing.cubic) });
  }, [stage, fill]);

  useEffect(() => {
    if (reduced) return undefined;
    sweep.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(sweep);
  }, [reduced, sweep]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const sweepStyle = useAnimatedStyle(() => ({ transform: [{ translateX: sweep.value * 160 }] }));

  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressFill, fillStyle]}>
          <LinearGradient colors={['#F3DDA6', GOLD, '#B8842F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          {!reduced ? (
            <Animated.View style={[styles.shimmer, sweepStyle]}>
              <LinearGradient
                colors={['transparent', 'rgba(255,255,255,0.65)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          ) : null}
        </Animated.View>
      </View>
      <AppText variant="small" style={styles.progressLabel}>
        {label}
      </AppText>
    </View>
  );
}

const FEATHER = require('../../../assets/images/splash-icon.png') as number;

function Ring({ size, dashed, opacity, spin }: { size: number; dashed?: 'dashed' | 'dotted'; opacity: number; spin?: 1 | -1 }) {
  const { reduced } = useMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (!spin || reduced) return undefined;
    turn.value = withRepeat(withTiming(1, { duration: spin === 1 ? 60000 : 90000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(turn);
  }, [spin, reduced, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360 * (spin ?? 1)}deg` }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ring,
        { width: size, height: size, borderRadius: size / 2, borderStyle: dashed ?? 'solid', opacity },
        style,
      ]}
    />
  );
}

function Dot({ index }: { index: number }) {
  const { reduced } = useMotion();
  const o = useSharedValue(index === 0 ? 1 : 0.35);
  useEffect(() => {
    if (reduced) return undefined;
    o.value = withDelay(index * 200, withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.3, { duration: 700 })), -1, false));
    return () => cancelAnimation(o);
  }, [index, reduced, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: 0.85 + o.value * 0.4 }] }));
  return <Animated.View style={[styles.dot, style]} />;
}

/**
 * Brand splash shown once per launch, right after the native splash: the painting fades in, the
 * feather badge floats inside slowly turning gold rings, the name rises into place. It holds still
 * when the phone asks for reduced motion, and moves on by itself after a moment.
 */
export function BrandSplash() {
  const router = useRouter();
  const { t } = useTranslation();
  const { reduced } = useMotion();
  const { width, height } = useWindowDimensions();
  const hero = artwork('homeHero');
  const skyline = artwork('deco.brij-silhouette');

  const glow = useSharedValue(0.8);
  const float = useSharedValue(0);
  const rise = useSharedValue(reduced ? 1 : 0);
  const [progress, setProgress] = useState<SplashProgress>(null);
  const settled = useRef(false);

  useEffect(() => {
    if (reduced) return undefined;
    glow.value = withRepeat(withSequence(withTiming(1, { duration: 2250 }), withTiming(0.75, { duration: 2250 })), -1, false);
    float.value = withRepeat(withSequence(withTiming(1, { duration: 2500, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2500, easing: Easing.inOut(Easing.sin) })), -1, false);
    rise.value = withDelay(250, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) }));
    return () => {
      cancelAnimation(glow);
      cancelAnimation(float);
    };
  }, [reduced, glow, float, rise]);

  // Check for and fetch an EAS update right here, while the splash is already on screen (owner
  // decision 2026-12-23) — not the usual quiet background check, which still runs separately on
  // every later launch and app-resume (`useAppUpdate`/`UpdateBanner`) and is exactly what keeps
  // working below if this one times out, errors, or updates are off in this build: nothing here
  // ever "fails" outwards, it only ever resolves to "proceed as normal".
  useEffect(() => {
    let cancelled = false;
    const baseHold = new Promise<void>((resolve) => {
      setTimeout(resolve, reduced ? BASE_HOLD_MS.reduced : BASE_HOLD_MS.full);
    });
    const updateCheck = checkAndFetchUpdateForSplash((stage) => {
      if (!cancelled) setProgress(stage);
    }, UPDATE_TIMEOUT_MS);

    void (async () => {
      const [, outcome] = await Promise.all([baseHold, updateCheck]);
      if (cancelled || settled.current) return;
      settled.current = true;
      await finish(outcome);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `finish` is stable for this mount's lifetime
  }, [reduced]);

  async function finish(outcome: SplashUpdateOutcome): Promise<void> {
    if (outcome === 'ready') {
      setProgress('applying');
      await markUpdateJustApplied(null);
      await new Promise((resolve) => setTimeout(resolve, APPLYING_HOLD_MS));
      await restartToApplyUpdate(); // normally the app restarts onto the new code and nothing below
      // this runs at all; if the native reload itself silently failed, fall through to the ordinary
      // path below rather than leaving the splash stuck on "Almost there…" forever.
    }
    // 'none' | 'off' | 'error' | 'timeout', or a failed reload above: proceed exactly as before.
    markSplashShown();
    router.replace('/' as never); // the entry route decides: welcome, login or home
  }

  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 0.92 + glow.value * 0.12 }] }));
  const featherStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * float.value }, { rotate: `${8 - 4 * float.value}deg` }],
  }));
  const riseStyle = useAnimatedStyle(() => ({ opacity: rise.value, transform: [{ translateY: (1 - rise.value) * 14 }] }));

  const centerY = Math.round(height * 0.5);
  const artHeight = Math.round(height * 0.51);

  return (
    <View style={styles.root} accessible accessibilityLabel={t('common.appName')} accessibilityRole="image">
      <LinearGradient colors={['#7A1B2B', '#5C1523', '#340C15']} locations={[0, 0.52, 1]} style={StyleSheet.absoluteFill} />
      {hero ? (
        <Image source={hero} contentFit="cover" contentPosition="right top" style={{ position: 'absolute', top: 0, left: 0, width, height: artHeight, opacity: 0.92 }} accessible={false} />
      ) : null}
      <LinearGradient
        colors={['rgba(52,12,21,0.35)', 'rgba(52,12,21,0)', 'rgba(92,21,35,0.85)', '#5C1523']}
        locations={[0, 0.3, 0.82, 1]}
        style={{ position: 'absolute', top: 0, left: 0, width, height: artHeight }}
      />

      <View style={[styles.centerLayer, { top: centerY - 4 }]} pointerEvents="none">
        <Ring size={352} dashed="dotted" opacity={0.22} spin={-1} />
        <Ring size={276} opacity={0.18} />
        <Ring size={208} dashed="dashed" opacity={0.3} spin={1} />
        <Ring size={150} opacity={0.55} />
        <Animated.View style={[styles.glow, glowStyle]} />
        <LinearGradient colors={['#A12A3D', '#6E1727']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.disc}>
          <Animated.View style={featherStyle}>
            <Image source={FEATHER} contentFit="contain" style={styles.feather} accessible={false} />
          </Animated.View>
        </LinearGradient>
      </View>

      <Animated.View style={[styles.words, { top: centerY + DISC / 2 + 22 }, riseStyle]}>
        <AppText variant="display" display align="center" style={styles.name}>
          {t('common.appName')}
        </AppText>
        <View style={styles.divider}>
          <LinearGradient colors={['rgba(230,200,133,0)', GOLD]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.line} />
          <View style={styles.diamond} />
          <LinearGradient colors={[GOLD, 'rgba(230,200,133,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.line} />
        </View>
        <AppText variant="subtitle" display italic align="center" style={styles.radhe}>
          {t('home.greeting')}
        </AppText>
        <AppText variant="small" align="center" style={styles.tag}>
          {t('home.heroTitle')}
        </AppText>
      </Animated.View>

      {skyline ? (
        <Image source={skyline} contentFit="contain" contentPosition="bottom center" tintColor={GOLD} style={[styles.skyline, { width }]} accessible={false} />
      ) : null}
      <LinearGradient colors={['rgba(40,9,17,0)', 'rgba(40,9,17,0.85)']} style={styles.fade} pointerEvents="none" />
      {progress ? (
        <View style={styles.progressSlot} pointerEvents="none">
          <UpdateProgress stage={progress} label={t(`updates.splash${progress === 'checking' ? 'Checking' : progress === 'downloading' ? 'Downloading' : 'Applying'}`)} />
        </View>
      ) : (
        <View style={styles.dots} pointerEvents="none">
          <Dot index={0} />
          <Dot index={1} />
          <Dot index={2} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#5C1523', overflow: 'hidden' },
  centerLayer: { position: 'absolute', left: 0, right: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1, borderColor: GOLD },
  glow: { position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(230,200,133,0.22)' },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    borderWidth: 2,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 14 },
    elevation: 14,
  },
  feather: { width: 74, height: 74 },
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 4, paddingHorizontal: 24 },
  name: { color: '#FFF6E8', fontSize: 46, lineHeight: 54, letterSpacing: 0.4, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 16, textShadowOffset: { width: 0, height: 2 } },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, width: 200, marginVertical: 8 },
  line: { flex: 1, height: 1 },
  diamond: { width: 8, height: 8, backgroundColor: GOLD, transform: [{ rotate: '45deg' }] },
  radhe: { color: GOLD, fontSize: 22, lineHeight: 28 },
  tag: { color: 'rgba(253,246,239,0.78)', maxWidth: 260, marginTop: 6 },
  skyline: { position: 'absolute', left: 0, bottom: 0, height: 70, opacity: 0.32 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 78, flexDirection: 'row', justifyContent: 'center', gap: 9 },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: GOLD },
  progressSlot: { position: 'absolute', left: 0, right: 0, bottom: 64, alignItems: 'center' },
  progressWrap: { width: 196, alignItems: 'center', gap: 10 },
  progressTrack: { width: '100%', height: 6, borderRadius: 3, backgroundColor: 'rgba(230,200,133,0.18)', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3, overflow: 'hidden' },
  shimmer: { position: 'absolute', top: 0, bottom: 0, width: 60 },
  progressLabel: { color: 'rgba(253,246,239,0.82)' },
});
