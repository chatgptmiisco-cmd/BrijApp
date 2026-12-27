import { Image } from 'expo-image';
import { usePathname, useRouter } from 'expo-router';
import { Pointer } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { guideEnabled } from '@/core/config/feature-flags';
import { artwork } from '@/theme/artwork';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { useGuideStore, type ActiveTour } from './guide-store';
import type { GuideTour } from './guide-types';
import { getTour, tourCopy } from './registry';
import { TourIcon } from './tour-icons';
import { measureTarget, onTargetTouched, type Rect } from './target-registry';
import { useGuideText } from './useGuideText';

const PAD = 8;
const DIM = 'rgba(16, 24, 30, 0.80)';
/** After this long without finding the target, the card says the part is not on screen. */
const MISSING_AFTER_MS = 2200;

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && Math.abs(a.x - b.x) < 1.5 && Math.abs(a.y - b.y) < 1.5 && Math.abs(a.w - b.w) < 1.5 && Math.abs(a.h - b.h) < 1.5);

/** Mounted once at the root. Draws nothing unless a tour is on screen. */
export function GuideOverlay() {
  const active = useGuideStore((s) => s.active);
  if (!guideEnabled() || !active) return null;
  const tour = getTour(active.tourId);
  if (!tour) return null;
  return <TourLayer key={active.tourId} tour={tour} active={active} />;
}

function TourLayer({ tour, active }: { tour: GuideTour; active: ActiveTour }) {
  const { colors } = useTheme();
  const { lang, ui } = useGuideText();
  const { reduced } = useMotion();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const store = useGuideStore.getState;

  const { index } = active;
  const step = index > 0 ? tour.steps[index - 1] : undefined;
  const copy = tourCopy(tour, lang);
  const stepCopy = step ? copy.steps[step.id] : undefined;
  const title = step ? stepCopy?.title ?? '' : copy.title;
  const total = tour.steps.length;
  const isLast = index === total;

  // Open the right screen for this step (once per step; the person may then wander and the guide will not fight them).
  const lastRoute = useRef<string | null>(null);
  useEffect(() => {
    const route = step?.route ?? tour.route;
    const key = `${index}:${route}`;
    if (lastRoute.current === key) return;
    lastRoute.current = key;
    if (pathname !== route) router.navigate(route as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- navigate once per step only
  }, [index, step?.route, tour.route]);

  // Find the target and follow it (scrolling, animations, rotation, a language change that re-wraps text).
  const stepKey = `${tour.id}:${index}`;
  const [measured, setMeasured] = useState<{ key: string; rect: Rect | null }>({ key: '', rect: null });
  const [gaveUpKey, setGaveUpKey] = useState('');
  const rect = measured.key === stepKey ? measured.rect : null;
  const gaveUp = gaveUpKey === stepKey;
  const target = step?.target;
  useEffect(() => {
    if (!target) return undefined;
    let alive = true;
    const tick = async () => {
      const r = await measureTarget(target);
      if (alive) setMeasured((prev) => (prev.key === stepKey && sameRect(prev.rect, r) ? prev : { key: stepKey, rect: r }));
    };
    void tick();
    const poll = setInterval(() => void tick(), 300);
    const giveUp = setTimeout(() => alive && setGaveUpKey(stepKey), MISSING_AFTER_MS);
    return () => {
      alive = false;
      clearInterval(poll);
      clearTimeout(giveUp);
    };
  }, [target, stepKey]);

  const onScreen = !!rect && rect.y + rect.h > insets.top && rect.y < height - insets.bottom && rect.x + rect.w > 0 && rect.x < width;
  const spot = target && rect && onScreen ? rect : null;
  const missing = !!target && !spot && gaveUp;

  // Spotlight geometry, animated between steps.
  const cx = useSharedValue(width / 2);
  const cy = useSharedValue(height / 2);
  const cw = useSharedValue(0);
  const ch = useSharedValue(0);
  const ringOpacity = useSharedValue(0);
  useEffect(() => {
    const d = reduced ? 0 : 340;
    const ease = { duration: d, easing: Easing.out(Easing.cubic) };
    if (spot) {
      cx.value = withTiming(spot.x - PAD, ease);
      cy.value = withTiming(spot.y - PAD, ease);
      cw.value = withTiming(spot.w + PAD * 2, ease);
      ch.value = withTiming(spot.h + PAD * 2, ease);
      ringOpacity.value = withTiming(1, { duration: d });
    } else {
      cx.value = withTiming(width / 2, ease);
      cy.value = withTiming(height / 2, ease);
      cw.value = withTiming(0, ease);
      ch.value = withTiming(0, ease);
      ringOpacity.value = withTiming(0, { duration: d });
    }
  }, [spot?.x, spot?.y, spot?.w, spot?.h, !!spot, width, height, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  const topStyle = useAnimatedStyle(() => ({ position: 'absolute', left: 0, right: 0, top: 0, height: cy.value, backgroundColor: DIM }));
  const bottomStyle = useAnimatedStyle(() => ({ position: 'absolute', left: 0, right: 0, top: cy.value + ch.value, bottom: 0, backgroundColor: DIM }));
  const leftStyle = useAnimatedStyle(() => ({ position: 'absolute', left: 0, top: cy.value, width: cx.value, height: ch.value, backgroundColor: DIM }));
  const rightStyle = useAnimatedStyle(() => ({ position: 'absolute', left: cx.value + cw.value, right: 0, top: cy.value, height: ch.value, backgroundColor: DIM }));
  const ringStyle = useAnimatedStyle(() => ({ position: 'absolute', left: cx.value - 3, top: cy.value - 3, width: cw.value + 6, height: ch.value + 6, opacity: ringOpacity.value }));

  // A gentle pulse around the spotlight (still when motion is reduced).
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      pulse.value = 0;
      return undefined;
    }
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 })), -1);
    return () => cancelAnimation(pulse);
  }, [reduced, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: cx.value - 3 - pulse.value * 8,
    top: cy.value - 3 - pulse.value * 8,
    width: cw.value + 6 + pulse.value * 16,
    height: ch.value + 6 + pulse.value * 16,
    opacity: ringOpacity.value * (1 - pulse.value) * 0.7,
  }));

  // Card placement: beside the spotlight, on the roomier side; centred when there is nothing to point at.
  const [cardH, setCardH] = useState(0);
  const cardW = Math.min(width - spacing.lg * 2, 460);
  let cardTop = (height - cardH) / 2;
  if (spot) {
    const below = spot.y + spot.h + PAD + 18;
    const above = spot.y - PAD - 18 - cardH;
    const roomBelow = height - insets.bottom - below;
    cardTop = roomBelow >= cardH || above < insets.top + 8 ? below : above;
  }
  cardTop = Math.max(insets.top + 8, Math.min(cardTop, height - insets.bottom - cardH - 8));

  // Touching the highlighted control moves a "tap" step along (the control itself still does its normal job).
  useEffect(() => {
    if (!step || step.kind !== 'tap' || !step.target) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onTargetTouched((id) => {
      if (id !== step.target) return;
      clearTimeout(timer);
      timer = setTimeout(() => store().next(), 450);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [step, store]);

  // Android back button pauses the guide instead of leaving the screen underneath.
  useEffect(() => {
    if (Platform.OS === 'web') return undefined; // no hardware back button in a browser (BackHandler logs an error there)
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      store().pause();
      return true;
    });
    return () => sub.remove();
  }, [store]);

  // Screen readers hear each step as it appears.
  const bodyText = step ? stepCopy?.body ?? '' : `${copy.what} ${copy.why}`;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${title}. ${bodyText}`);
  }, [index, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const art = tour.art ? artwork(tour.art) : null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" accessibilityViewIsModal>
      <Animated.View style={topStyle} />
      <Animated.View style={bottomStyle} />
      <Animated.View style={leftStyle} />
      <Animated.View style={rightStyle} />
      <Animated.View pointerEvents="none" style={[ringStyle, styles.ring, { borderColor: colors.accent }]} />
      <Animated.View pointerEvents="none" style={[pulseStyle, styles.ring, { borderColor: colors.accent }]} />
      {spot && step?.kind === 'tap' ? <PointerHand spot={spot} reduced={reduced} color={colors.accent} /> : null}

      <Animated.View
        key={index}
        entering={reduced ? undefined : FadeIn.duration(220)}
        onLayout={(e) => setCardH(e.nativeEvent.layout.height)}
        accessibilityLiveRegion="polite"
        style={[
          styles.card,
          { width: cardW, left: (width - cardW) / 2, top: cardTop, opacity: cardH > 0 ? 1 : 0, backgroundColor: colors.card, borderColor: colors.accent },
        ]}
      >
        <View style={styles.cardHead}>
          {index === 0 ? (
            <View style={[styles.medal, { borderColor: colors.accent, backgroundColor: colors.primarySoft }]} accessible={false}>
              {art ? <Image source={art} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} /> : <TourIcon id={tour.id} size={26} color={colors.primary} />}
            </View>
          ) : null}
          <View style={styles.headText}>
            <AppText variant="caption" weight="bold" color="primary">
              {index === 0 ? copy.summary : `${ui('howLabel')} · ${ui('stepOf', { n: index, total })}`}
            </AppText>
            <AppText variant="title" display accessibilityRole="header">{title}</AppText>
          </View>
        </View>

        <ScrollView style={{ maxHeight: height * 0.4 }} showsVerticalScrollIndicator={false}>
          {index === 0 ? (
            <View style={styles.gap}>
              <View>
                <AppText variant="bodyLarge" weight="bold" color="primary">{ui('whatLabel')}</AppText>
                <AppText variant="subtitle">{copy.what}</AppText>
              </View>
              <View>
                <AppText variant="bodyLarge" weight="bold" color="primary">{ui('whyLabel')}</AppText>
                <AppText variant="subtitle">{copy.why}</AppText>
              </View>
            </View>
          ) : (
            <View style={styles.gap}>
              <AppText variant="subtitle">{bodyText}</AppText>
              {step?.kind === 'tap' && spot ? <AppText variant="bodyLarge" weight="bold" color="primary">{ui('tapHint')}</AppText> : null}
              {missing ? <AppText variant="bodyLarge" color="textSecondary">{ui('missingHint')}</AppText> : null}
            </View>
          )}
        </ScrollView>

        <View style={styles.buttons}>
          <CardButton label={ui('skip')} tone="ghost" onPress={() => store().skip()} />
          <View style={styles.grow} />
          {index > 0 ? <CardButton label={ui('back')} tone="outline" onPress={() => store().prev()} /> : null}
          {step?.kind === 'tap' && spot ? (
            <CardButton label={ui('skipStep')} tone="outline" onPress={() => store().next()} />
          ) : (
            <CardButton label={index === 0 ? ui('letsBegin') : isLast ? ui('finish') : ui('next')} tone="solid" onPress={() => store().next()} />
          )}
        </View>
      </Animated.View>
    </View>
  );
}

/** A small hand that taps beside the highlighted control. Still when motion is reduced. */
function PointerHand({ spot, reduced, color }: { spot: Rect; reduced: boolean; color: string }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduced) return undefined;
    t.value = withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0, { duration: 650 })), -1);
    return () => cancelAnimation(t);
  }, [reduced, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -t.value * 8 }, { translateX: -t.value * 5 }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: spot.x + spot.w * 0.5, top: spot.y + spot.h * 0.55 }, style]}>
      <Pointer size={40} color={color} fill="#FFF6DF" strokeWidth={1.8} />
    </Animated.View>
  );
}

function CardButton({ label, tone, onPress }: { label: string; tone: 'solid' | 'outline' | 'ghost'; onPress: () => void }) {
  const { colors } = useTheme();
  const solid = tone === 'solid';
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.btn,
        solid && { backgroundColor: colors.primary },
        tone === 'outline' && { borderWidth: 2, borderColor: colors.primary },
      ]}
    >
      <AppText variant="bodyLarge" weight="bold" color={solid ? 'onPrimary' : 'primary'} numberOfLines={1}>{label}</AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 3, borderRadius: radius.xl },
  card: { position: 'absolute', borderRadius: radius.xl, borderWidth: 2, padding: spacing.lg, gap: spacing.md, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headText: { flex: 1, gap: 2 },
  medal: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  gap: { gap: spacing.md },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  btn: { minHeight: 48, paddingHorizontal: spacing.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
