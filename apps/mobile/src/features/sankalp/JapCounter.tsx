import { LinearGradient } from 'expo-linear-gradient';
import { Check, Sparkles, Undo2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { mix, radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useToast } from '@/components/Toast';
import { haptic } from '@/core/haptics';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { useSankalpStore } from '@/stores/sankalp-store';
import { displayFontFamily } from '@/theme/fonts';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import {
  defaultJapName,
  JAP_NAMES,
  japNameByKey,
  japNameLatin,
  japNameScript,
  readJapName,
  writeJapName,
  type JapMotif,
  type JapName,
} from './jap-names';
import { JapSoundControls, useJapSound } from './JapSoundControls';
import { MalaRing } from './MalaRing';
import { completedMala, malaProgress } from './sankalp-logic';

const log = createLogger('jap');
const CELEBRATE_MS = 2600;

/** The name chosen for this goal (saved on the phone), or the one its title points to. */
function useJapName(goalId: string, title: string): { name: JapName; choose: (name: JapName) => void } {
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const stored = await readJapName(db, owner.id, goalId);
        if (!cancelled) setKey(stored);
      } catch (error) {
        log.warn('could not read the chosen name', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [goalId]);
  const choose = useCallback(
    (name: JapName) => {
      setKey(name.key);
      void (async () => {
        try {
          const owner = await identityRepository.ensureActiveOwner();
          const { db } = await getDatabase();
          await writeJapName(db, owner.id, goalId, name.key, new Date().toISOString());
        } catch (error) {
          log.warn('could not save the chosen name', error);
        }
      })();
    },
    [goalId],
  );
  return { name: japNameByKey(key) ?? defaultJapName(title), choose };
}

/** A small shape that floats up with the name on a tap: a lotus, a bow or a spark. */
function Motif({ kind, color }: { kind: JapMotif; color: string }) {
  if (kind === 'lotus') {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Ellipse cx={12} cy={13} rx={3} ry={8} fill={color} />
        <Ellipse cx={12} cy={13} rx={3} ry={8} fill={color} transform="rotate(-40 12 20)" />
        <Ellipse cx={12} cy={13} rx={3} ry={8} fill={color} transform="rotate(40 12 20)" />
      </Svg>
    );
  }
  if (kind === 'bow') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
        <Path d="M6 3c8 3 8 15 0 18" />
        <Path d="M6 12h15" />
        <Path d="M17 8l4 4-4 4" />
      </Svg>
    );
  }
  return <Sparkles size={22} color={color} strokeWidth={2} />;
}

/** One thing that rises from the button and fades as `tap` runs from 0 to 1. */
function Floater({ tap, x, delay, children }: { tap: SharedValue<number>; x: number; delay: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (tap.value - delay) / (1 - delay)));
    return {
      opacity: interpolate(p, [0, 0.1, 0.72, 1], [0, 0.95, 0, 0]),
      transform: [
        { translateX: x },
        { translateY: interpolate(p, [0, 0.72], [10, -150], 'clamp') },
        { scale: interpolate(p, [0, 0.72], [0.7, 1.1], 'clamp') },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.floater, style]}>
      {children}
    </Animated.View>
  );
}

interface JapCounterProps {
  goalId: string;
  goalTitle: string;
  /** Net total for the goal's current period (derived from the ledger). */
  total: number;
  lifetime: number;
  disabled?: boolean;
  /** Web only: the widest the ring may be (the card it sits in). Native leaves it unset. */
  maxSize?: number;
}

/**
 * Digital mala for Naam Jap. The person chooses which name they chant (Radha, Krishna, Ram, Shiv, Hanuman) and
 * the big round button shows that name with a soft glow; each tap sends a ring outwards and floats the name and a
 * small shape up. Every tap is applied instantly and appended to the durable ledger (serialised, in order); if a
 * write fails the count is rolled back and the user is told, so the number on screen is never one that was not
 * saved. All motion stops when the phone's "remove animations" setting is on. Each tap says the name once (the person's own
 * recording or the phone's voice; can be switched off); no forced vibration.
 */
export function JapCounter({ goalId, goalTitle, total, lifetime, disabled, maxSize }: JapCounterProps) {
  const { t } = useTranslation();
  const { colors, isDark, language } = useTheme();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const log2 = useSankalpStore((s) => s.log);
  const undoLast = useSankalpStore((s) => s.undoLast);
  const { reduced, spring } = useMotion();
  const { name, choose } = useJapName(goalId, goalTitle);
  const sound = useJapSound(name);

  const [celebrate, setCelebrate] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const breath = useSharedValue(0);
  const tap = useSharedValue(1);
  const press = useSharedValue(1);
  useEffect(() => {
    if (reduced) {
      breath.set(0.5);
      return;
    }
    breath.set(withRepeat(withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [reduced, breath]);

  const { malas, beadsInCurrent } = malaProgress(total);
  const size = Math.min(330, width - 40, maxSize ?? Number.POSITIVE_INFINITY);
  const disc = Math.round(size * 0.64);
  const accent = celebrate ? '#E0B454' : name.aura;

  const aura = useAnimatedStyle(() => ({
    opacity: 0.22 + 0.3 * breath.value,
    transform: [{ scale: 1 + 0.07 * breath.value }],
  }));
  const glow = useAnimatedStyle(() => ({
    textShadowRadius: 10 + 14 * breath.value,
  }));
  const ripple = useAnimatedStyle(() => ({
    opacity: interpolate(tap.value, [0, 0.45, 1], [0.6, 0, 0]),
    transform: [{ scale: interpolate(tap.value, [0, 0.45, 1], [0.72, 1.32, 1.32]) }],
  }));
  const bump = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(tap.value, [0, 0.1, 0.3, 1], [1, 1.28, 1, 1]) }] }));
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  const onTap = () => {
    haptic.light();
    sound.play();
    if (!reduced) {
      tap.set(0);
      tap.set(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }));
      press.set(withSequence(withSpring(1.035, spring), withSpring(1, spring)));
    }
    void log2(goalId, 1, 'jap').then((ok) => {
      if (!ok) {
        toast.show(t('sankalp.saveError'), 'error');
        return;
      }
      if (completedMala(total + 1)) {
        haptic.success();
        setCelebrate(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCelebrate(false), CELEBRATE_MS);
      }
    });
  };

  const script = japNameScript(name, language);
  const latin = japNameLatin(name, language);
  const serif = displayFontFamily(language === 'gu' ? 'gu' : 'hi');
  const wash = isDark ? mix(colors.card, name.d1, 0.28) : name.wash;
  const lit = isDark ? colors.primary : name.bead;
  const petal = '#FFD9A8';
  const shownCount = celebrate ? 108 : beadsInCurrent;

  return (
    <View style={styles.wrap}>
      <View style={styles.pickerWrap}>
        <AppText variant="small" color="textSecondary">
          {t('sankalp.japChoose')}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {JAP_NAMES.map((n) => {
            const on = n.key === name.key;
            const second = japNameLatin(n, language);
            return (
              <PressableScale
                key={n.key}
                onPress={() => choose(n)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={n.lat}
                accessibilityState={{ selected: on }}
                style={[styles.chip, { backgroundColor: on ? colors.primary : colors.primarySoft }]}
              >
                {on ? <Check size={14} color={colors.onPrimary} strokeWidth={2.6} /> : null}
                <AppText variant="body" weight="bold" style={{ color: on ? colors.onPrimary : colors.text }}>
                  {japNameScript(n, language)}
                </AppText>
                {second ? (
                  <AppText variant="small" style={{ color: on ? colors.onPrimary : colors.textSecondary }}>
                    {second}
                  </AppText>
                ) : null}
              </PressableScale>
            );
          })}
        </ScrollView>
      </View>

      <View style={[styles.stage, { width: size, height: size }]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.aura, { backgroundColor: accent, margin: -22, borderRadius: size }, aura]}
        />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: wash }]} />
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
          <MalaRing size={size} done={celebrate ? 108 : beadsInCurrent} litColor={lit} gold={celebrate} />
        </View>
        <Animated.View
          pointerEvents="none"
          style={[styles.disc, { width: disc, height: disc, borderRadius: disc / 2, marginTop: -disc / 2, marginLeft: -disc / 2, borderWidth: 3, borderColor: name.ring }, ripple]}
        />
        <Floater tap={tap} x={-70} delay={0}>
          <Text style={[styles.floatName, { fontFamily: serif, color: '#FFF0D8', textShadowColor: name.glow }]}>{script}</Text>
        </Floater>
        <Floater tap={tap} x={-10} delay={0.04}>
          <Text style={[styles.floatName, { fontFamily: serif, color: '#FFF0D8', textShadowColor: name.glow }]}>{script}</Text>
        </Floater>
        <Floater tap={tap} x={60} delay={0.09}>
          <Text style={[styles.floatName, { fontFamily: serif, color: '#FFF0D8', textShadowColor: name.glow }]}>{script}</Text>
        </Floater>
        <Floater tap={tap} x={-40} delay={0.12}>
          <Motif kind={name.motif} color={petal} />
        </Floater>
        <Floater tap={tap} x={30} delay={0.2}>
          <Motif kind={name.motif} color={petal} />
        </Floater>

        <Animated.View style={[styles.discHolder, { width: disc, height: disc, marginTop: -disc / 2, marginLeft: -disc / 2 }, pressStyle]}>
          <PressableScale
            onPress={onTap}
            disabled={disabled}
            scaleTo={0.94}
            accessibilityRole="button"
            accessibilityLabel={`${t('sankalp.japTap')}: ${name.lat}`}
            accessibilityHint={t('sankalp.japTapHint')}
            accessibilityValue={{ text: t('sankalp.japBeads', { n: beadsInCurrent }) }}
            style={[styles.discPress, { borderRadius: disc / 2, opacity: disabled ? 0.5 : 1 }]}
          >
            <LinearGradient
              colors={isDark ? [colors.primary, mix(colors.primary, '#000000', 0.35)] : [name.d1, name.d2]}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={[styles.discFill, { borderRadius: disc / 2 }]}
            >
              <Animated.Text
                accessibilityElementsHidden
                style={[
                  styles.nameText,
                  { fontFamily: serif, fontSize: Math.round(disc * 0.29), lineHeight: Math.round(disc * 0.36), textShadowColor: name.glow },
                  glow,
                ]}
              >
                {script}
              </Animated.Text>
              {latin ? (
                <AppText variant="caption" color="onPrimary" accessibilityElementsHidden style={styles.latin}>
                  {latin.toUpperCase()}
                </AppText>
              ) : null}
              <Animated.View style={bump}>
                <AppText variant="metric" color="onPrimary" accessibilityElementsHidden>
                  {shownCount}
                </AppText>
              </Animated.View>
              <AppText variant="small" color="onPrimary" accessibilityElementsHidden>
                {celebrate ? t('sankalp.japMalaDone') : t('sankalp.japTap')}
              </AppText>
            </LinearGradient>
          </PressableScale>
        </Animated.View>
      </View>

      <AppText variant="bodyLarge" display weight="bold" accessibilityLiveRegion="polite">
        {t('sankalp.japMala', { n: malas + 1 })} · {t('sankalp.japBeads', { n: beadsInCurrent })}
      </AppText>

      <View style={[styles.stats, { backgroundColor: colors.card }]}>
        <Stat value={total} label={t('sankalp.statToday')} />
        <View style={[styles.divider, { backgroundColor: colors.separator }]} />
        <Stat value={malas} label={t('sankalp.statMalas')} />
        <View style={[styles.divider, { backgroundColor: colors.separator }]} />
        <Stat value={lifetime} label={t('sankalp.statLifetime')} />
      </View>

      <JapSoundControls name={name} sound={sound} disabled={disabled} />

      <PressableScale
        onPress={() => {
          haptic.light();
          void undoLast(goalId).then((ok) => {
            if (!ok) toast.show(t('sankalp.nothingToUndo'));
          });
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={t('sankalp.undo')}
        style={[styles.undo, { backgroundColor: colors.primarySoft, opacity: disabled ? 0.5 : 1 }]}
      >
        <Undo2 size={18} color={colors.primary} strokeWidth={2} />
        <AppText variant="small" weight="medium" color="primary">
          {t('sankalp.undo')}
        </AppText>
      </PressableScale>
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="title" roboto weight="bold" maxScale={1.25}>
        {value}
      </AppText>
      <AppText variant="caption" color="textSecondary" align="center" maxScale={1.25}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.md },
  pickerWrap: { alignSelf: 'stretch', gap: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill },
  stage: { alignItems: 'center', justifyContent: 'center', marginTop: spacing.lg },
  aura: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  disc: { position: 'absolute', left: '50%', top: '50%' },
  discHolder: { position: 'absolute', left: '50%', top: '50%' },
  discPress: { flex: 1, borderWidth: 5, borderColor: '#FFF8F0', overflow: 'hidden', elevation: 8, shadowColor: '#6E1A2A', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } },
  discFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  nameText: { color: '#FFF8F0', textAlign: 'center', textShadowOffset: { width: 0, height: 0 }, includeFontPadding: false },
  latin: { letterSpacing: 2, opacity: 0.85, marginTop: -2 },
  floater: { position: 'absolute', left: '50%', top: '50%', width: 120, marginLeft: -60, marginTop: -16, alignItems: 'center' },
  floatName: { fontSize: 20, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10 },
  stats: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', borderRadius: 18, paddingVertical: spacing.md, paddingHorizontal: spacing.xs },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 46, paddingHorizontal: 24, borderRadius: radius.pill },
});
