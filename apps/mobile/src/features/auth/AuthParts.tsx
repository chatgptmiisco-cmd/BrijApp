import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCanGoBack, useRouter } from 'expo-router';
import { ArrowRight, Check, ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { mix, spacing } from '@mera-braj/design-tokens';
import { isStandardPassword, passwordStrength } from './auth-logic';
import { BrijSpinner } from '@/components/BrijLoader';
import { AppText, useTextScale } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { artwork } from '@/theme/artwork';
import { fontFamilyFor } from '@/theme/fonts';
import { useColumnStyle } from '@/theme/layout';
import { useTheme } from '@/theme/ThemeProvider';
import { useGateSplit } from '@/web/ui/gate-context';
import { OTP_LENGTH } from './auth-logic';
import { authService } from './auth-service';

// Painted-palette golds used on the maroon banner (decorative; the form below uses theme colours).
const GOLD_LIGHT = '#F3DDA6';
const GOLD = '#E6C885';
const BANNER_HEIGHT = 232;
const DISC = 76;

interface InputHandle {
  focus: () => void;
}

const FEATHER = require('../../../assets/images/splash-icon.png') as number;

/* ------------------------------------------------------------------------------------------ */
/* Screen frame: painted banner with the wordmark, the feather badge and the form below it     */
/* ------------------------------------------------------------------------------------------ */

export function AuthFrame({ children }: { children: ReactNode }) {
  const { colors, theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const hero = artwork('homeHero');
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const keyboardOpen = useKeyboardOpen();
  const [cta, setCta] = useState<ReactNode>(null);
  const split = useGateSplit();
  const column = useColumnStyle(560);
  return (
    <CtaSlot.Provider value={{ keyboardOpen, setCta }}>
    <KeyboardAvoidingView
      // Android draws edge to edge, so the window does not shrink for the keyboard: pad on both platforms
      behavior="padding"
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      <ScrollView
        style={styles.fill}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 20 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {split ? (
          <View style={styles.splitTop}>
            {canGoBack ? (
              <PressableScale onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={4} style={[styles.splitBack, { backgroundColor: colors.card, borderColor: colors.separator }]}>
                <ChevronLeft size={20} color={colors.text} strokeWidth={2} />
              </PressableScale>
            ) : null}
          </View>
        ) : (
        <View style={styles.hd}>
          <View style={styles.banner}>
            <LinearGradient
              colors={theme.gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {hero ? (
              <Image
                source={hero}
                contentFit="cover"
                contentPosition="right top"
                style={StyleSheet.absoluteFill}
                accessible={false}
              />
            ) : null}
            <LinearGradient
              colors={['rgba(52,12,21,0.78)', 'rgba(52,12,21,0.35)', 'rgba(52,12,21,0.08)']}
              locations={[0, 0.55, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
            {canGoBack ? (
              <PressableScale
                onPress={() => router.back()}
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                hitSlop={4}
                style={[styles.back, { top: insets.top + 8 }]}
              >
                <ChevronLeft size={22} color="#FFFFFF" strokeWidth={2} />
              </PressableScale>
            ) : null}
            <View style={[styles.brandName, { top: insets.top + 18 }]} accessible accessibilityRole="header">
              <AppText variant="small" serif italic weight="medium" style={styles.radhe}>
                {t('home.greeting')}
              </AppText>
              <AppText variant="headline" display style={styles.mera}>
                {t('common.appName')}
              </AppText>
              <View style={styles.ornament}>
                <View style={styles.diamond} />
                <View style={styles.dot} />
                <LinearGradient
                  colors={[GOLD, 'rgba(230,200,133,0.1)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.ornamentLine}
                />
              </View>
            </View>
          </View>
          <View style={styles.discWrap} pointerEvents="none">
            <LinearGradient
              colors={['#A12A3D', '#6E1727']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.disc, { borderColor: colors.background }]}
            >
              <Image source={FEATHER} contentFit="contain" style={styles.feather} accessible={false} />
            </LinearGradient>
          </View>
        </View>
        )}
        <View style={[styles.body, split && styles.bodySplit, column]}>{children}</View>
      </ScrollView>
      {keyboardOpen && cta ? (
        <View style={[styles.ctaBar, { backgroundColor: colors.background, borderTopColor: colors.separator }]}>{cta}</View>
      ) : null}
    </KeyboardAvoidingView>
    </CtaSlot.Provider>
  );
}

/** True while the on-screen keyboard is showing. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

const CtaSlot = createContext<{ keyboardOpen: boolean; setCta: (node: ReactNode) => void }>({
  keyboardOpen: false,
  setCta: () => undefined,
});

/**
 * The screen's main button. While the keyboard is open it is shown in a bar just above the keyboard
 * (so it can always be tapped while typing); the in-page copy keeps its place but is hidden then.
 */
export function PrimaryCta({ label, onPress, loading }: { label: string; onPress: () => void; loading?: boolean }) {
  const { keyboardOpen, setCta } = useContext(CtaSlot);
  const press = useRef(onPress);
  useEffect(() => {
    press.current = onPress;
  });
  useEffect(() => {
    setCta(keyboardOpen ? <GradientButton label={label} onPress={() => press.current()} loading={loading ?? false} /> : null);
    return () => setCta(null);
  }, [keyboardOpen, label, loading, setCta]);
  return (
    <View style={keyboardOpen ? styles.ctaHidden : null} pointerEvents={keyboardOpen ? 'none' : 'auto'} accessibilityElementsHidden={keyboardOpen} importantForAccessibility={keyboardOpen ? 'no-hide-descendants' : 'auto'}>
      <GradientButton label={label} onPress={onPress} loading={loading ?? false} />
    </View>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Pieces                                                                                      */
/* ------------------------------------------------------------------------------------------ */

export function AuthHeading({ title, lead }: { title: string; lead: string }) {
  return (
    <View style={styles.headingBox}>
      <AppText variant="headline" display color="heading" align="center" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="small" color="textSecondary" align="center" style={styles.lead}>
        {lead}
      </AppText>
    </View>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  icon?: LucideIcon;
  prefix?: ReactNode;
  trailing?: ReactNode;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  maxLength?: number;
  tag?: string;
  error?: string | undefined;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
}

/** Labelled rounded field with an icon (or a country prefix), focus ring and a text error that is not colour-only. */
export function Field({
  label,
  value,
  onChangeText,
  icon: Icon,
  prefix,
  trailing,
  placeholder,
  keyboardType,
  secureTextEntry,
  maxLength,
  tag,
  error,
  autoComplete,
  textContentType,
  autoCapitalize = 'none',
  returnKeyType,
  onSubmitEditing,
  focused,
  onFocus,
  onBlur,
}: FieldProps) {
  const { colors, language } = useTheme();
  const scale = useTextScale(1.4);
  const ref = useRef<InputHandle>(null);
  return (
    <View style={styles.fieldWrap}>
      <View style={styles.labelRow}>
        <AppText variant="small" weight="medium" color="textSecondary">
          {label}
        </AppText>
        {tag ? (
          <AppText variant="caption" color="textSecondary" style={styles.tag}>
            {tag}
          </AppText>
        ) : null}
      </View>
      <Pressable
        onPress={() => ref.current?.focus()}
        accessible={false}
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.error : focused ? colors.primary : colors.border,
          },
          focused ? { shadowColor: colors.primary, ...styles.inputFocus } : null,
        ]}
      >
        {prefix ?? (Icon ? <Icon size={20} color={focused ? colors.primary : colors.textSecondary} strokeWidth={2} /> : null)}
        <TextInput
          ref={ref as never}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={mix(colors.textSecondary, colors.background, 0.35)}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          maxLength={maxLength}
          autoComplete={autoComplete}
          textContentType={textContentType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={onFocus}
          onBlur={onBlur}
          accessibilityLabel={label}
          accessibilityHint={error}
          allowFontScaling={false}
          style={[
            styles.inputText,
            { color: colors.text, fontFamily: fontFamilyFor(language, 'regular'), fontSize: Math.round(16 * scale) },
          ]}
        />
        {trailing}
      </Pressable>
      {error ? (
        <AppText variant="small" color="error" accessibilityLiveRegion="polite" style={styles.fieldError}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

/** Two-way switch under the heading: Phone OTP | Email. */
export function Segmented({
  options,
  activeKey,
  onChange,
  label,
}: {
  options: readonly { key: string; label: string; icon: LucideIcon }[];
  activeKey: string;
  onChange: (key: string) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={[styles.seg, { backgroundColor: mix(colors.primarySoft, colors.background, 0.45) }]}
    >
      {options.map((o) => {
        const active = o.key === activeKey;
        const Icon = o.icon;
        return (
          <PressableScale
            key={o.key}
            onPress={() => !active && onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={o.label}
            style={[styles.segItem, active ? [styles.segActive, { backgroundColor: colors.card }] : null]}
          >
            <Icon size={17} color={active ? colors.primary : colors.textSecondary} strokeWidth={2} />
            <AppText variant="small" weight="medium" color={active ? 'primary' : 'textSecondary'} numberOfLines={1} maxScale={1.2}>
              {o.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function CheckRow({
  checked,
  onToggle,
  children,
  size = 20,
  accessibilityLabel,
}: {
  checked: boolean;
  onToggle: () => void;
  children: ReactNode;
  size?: number;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.checkRow}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={accessibilityLabel}
        hitSlop={10}
        style={[
          styles.box,
          { width: size, height: size, borderColor: checked ? colors.primary : colors.border },
          checked ? { backgroundColor: colors.primary } : { backgroundColor: colors.card },
        ]}
      >
        {checked ? <Check size={size - 7} color={colors.onPrimary} strokeWidth={3} /> : null}
      </Pressable>
      <View style={styles.fill}>{children}</View>
    </View>
  );
}

/** Brand-gradient pill with a trailing arrow. */
export function GradientButton({
  label,
  onPress,
  loading,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const { theme, colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      feedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[styles.cta, { shadowColor: colors.primary, opacity: disabled ? 0.55 : 1 }]}
    >
      <LinearGradient colors={theme.gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.ctaFill]} />
      {loading ? (
        <BrijSpinner size={24} color={colors.onPrimary} accent="#F3D58B" />
      ) : (
        <>
          <AppText variant="bodyLarge" weight="medium" color="onPrimary" numberOfLines={2} align="center">
            {label}
          </AppText>
          <ArrowRight size={20} color={colors.onPrimary} strokeWidth={2.2} />
        </>
      )}
    </PressableScale>
  );
}

function GoogleG() {
  return (
    <Svg width={22} height={22} viewBox="0 0 48 48" {...(Platform.OS === 'web' ? {} : { accessible: false })}>
      <Path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <Path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <Path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </Svg>
  );
}

/** Google's own button treatment: white with the multicolour G, in every theme. */
export function GoogleButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.google, { borderColor: colors.border }]}
    >
      <GoogleG />
      <AppText variant="body" weight="medium" numberOfLines={1} style={styles.googleText}>
        {label}
      </AppText>
    </PressableScale>
  );
}

/**
 * "Continue with Apple", drawn by iOS itself (Apple's review guidelines require its own button, which also
 * translates its wording into the phone's language). Shown only on an iPhone that can use it; nothing on Android.
 */
export function AppleButton({ onPress }: { onPress: () => void }) {
  const { isDark } = useTheme();
  const [Native, setNative] = useState<typeof import('expo-apple-authentication') | null>(null);
  useEffect(() => {
    let alive = true;
    void authService.isAppleAvailable().then((ok) => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      if (alive && ok) setNative(require('expo-apple-authentication') as typeof import('expo-apple-authentication'));
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!Native) return null;
  const { AppleAuthenticationButton, AppleAuthenticationButtonType, AppleAuthenticationButtonStyle } = Native;
  return (
    <AppleAuthenticationButton
      buttonType={AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={isDark ? AppleAuthenticationButtonStyle.WHITE : AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={27}
      style={styles.apple}
      onPress={onPress}
    />
  );
}

export function OrDivider({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.or}>
      <View style={[styles.orLine, { backgroundColor: colors.border }]} />
      <AppText variant="small" color="textSecondary">
        {label}
      </AppText>
      <View style={[styles.orLine, { backgroundColor: colors.border }]} />
    </View>
  );
}

/** A message that is announced to screen readers; used for the honest "not available" notice. */
export function Notice({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.notice, { backgroundColor: colors.primarySoft, borderColor: colors.border }]} accessibilityLiveRegion="polite">
      <AppText variant="small" color="text">
        {text}
      </AppText>
    </View>
  );
}

/** Six boxes backed by one hidden number field (so paste, autofill from SMS and the keyboard all work). */
export function OtpBoxes({
  value,
  onChange,
  label,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  error?: string | undefined;
}) {
  const { colors, language } = useTheme();
  const ref = useRef<InputHandle>(null);
  const active = Math.min(value.length, OTP_LENGTH - 1);
  return (
    <View style={styles.fieldWrap}>
      <Pressable onPress={() => ref.current?.focus()} accessible={false} style={styles.otpRow}>
        {Array.from({ length: OTP_LENGTH }, (_, i) => {
          const char = value[i] ?? '';
          const on = i === active;
          return (
            <View
              key={i}
              style={[
                styles.otpBox,
                { backgroundColor: colors.card, borderColor: error ? colors.error : on ? colors.primary : colors.border },
                on ? { shadowColor: colors.primary, ...styles.inputFocus } : null,
              ]}
            >
              <AppText variant="headline" display color="heading" accessible={false}>
                {char}
              </AppText>
            </View>
          );
        })}
        <TextInput
          ref={ref as never}
          value={value}
          onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, OTP_LENGTH))}
          keyboardType="number-pad"
          maxLength={OTP_LENGTH}
          autoFocus
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          accessibilityLabel={label}
          accessibilityHint={error}
          caretHidden
          style={[styles.otpHidden, { fontFamily: fontFamilyFor(language, 'regular') }]}
        />
      </Pressable>
      {error ? (
        <AppText variant="small" color="error" accessibilityLiveRegion="polite" align="center" style={styles.fieldError}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ctaBar: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, borderTopWidth: StyleSheet.hairlineWidth },
  ctaHidden: { opacity: 0 },
  fill: { flex: 1 },
  hd: { position: 'relative' },
  banner: {
    height: BANNER_HEIGHT,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
  },
  brandName: { position: 'absolute', left: 22, gap: 4, alignItems: 'flex-start' },
  radhe: { color: GOLD_LIGHT, letterSpacing: 0.6, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 8 },
  mera: { color: '#F6DC9A', letterSpacing: 0.8, fontSize: 36, lineHeight: 42, textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } },
  ornament: { flexDirection: 'row', alignItems: 'center', gap: 7, width: 176, marginTop: 2 },
  back: { position: 'absolute', left: 16, zIndex: 3, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  diamond: { width: 7, height: 7, backgroundColor: GOLD, transform: [{ rotate: '45deg' }] },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: GOLD, opacity: 0.8 },
  ornamentLine: { flex: 1, height: 1 },
  discWrap: { position: 'absolute', left: 0, right: 0, bottom: -DISC / 2, alignItems: 'center' },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  feather: { width: 50, height: 50, transform: [{ rotate: '8deg' }] },
  body: { paddingHorizontal: 22, paddingTop: DISC / 2 + 14, gap: 14 },
  bodySplit: { paddingHorizontal: 32, paddingTop: 12 },
  splitTop: { paddingHorizontal: 32, paddingTop: 36, minHeight: 80 },
  splitBack: { width: 40, height: 40, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  headingBox: { alignItems: 'center', gap: spacing.xs },
  lead: { maxWidth: 300 },
  fieldWrap: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', paddingLeft: 4 },
  tag: { marginLeft: 6 },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  inputFocus: { shadowOpacity: 0.14, shadowRadius: 4, shadowOffset: { width: 0, height: 0 }, elevation: 0 },
  inputText: { flex: 1, minWidth: 0, paddingVertical: 12 },
  fieldError: { paddingLeft: 4 },
  seg: { flexDirection: 'row', padding: 4, borderRadius: 18, gap: 4 },
  segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 42, borderRadius: 14 },
  segActive: { shadowColor: '#30241F', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  box: { borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  cta: {
    minHeight: 56,
    borderRadius: 28,
    overflow: 'visible',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowOpacity: 0.32,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
    paddingHorizontal: 20,
  },
  ctaFill: { borderRadius: 28 },
  google: {
    minHeight: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  googleText: { color: '#30241F' },
  apple: { height: 54, width: '100%' },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth },
  notice: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 12 },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  otpBox: { flex: 1, height: 58, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  otpHidden: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.02, fontSize: 1 },
});

/** Four-segment strength bar with a plain label and the rule, shown under a NEW password field (sign-up, reset). */
export function PasswordMeter({ password }: { password: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const score = passwordStrength(password);
  const meets = isStandardPassword(password);
  const tone = score <= 1 || !meets ? colors.error : score === 3 ? colors.warning : colors.success;
  const label = score === 0 ? t('auth.passwordRules') : !meets || score <= 1 ? t('auth.strengthWeak') : score === 4 ? t('auth.strengthStrong') : t('auth.strengthOk');
  return (
    <View style={{ gap: 6 }} accessibilityLiveRegion="polite">
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[1, 2, 3, 4].map((i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= score ? tone : colors.border }} />
        ))}
      </View>
      <AppText variant="small" color="textSecondary">{label}</AppText>
      {score > 0 && !meets ? <AppText variant="small" color="textSecondary">{t('auth.passwordRules')}</AppText> : null}
    </View>
  );
}
