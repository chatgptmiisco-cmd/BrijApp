import { useLocalSearchParams, useRouter } from 'expo-router';
import { Eye, EyeOff, Lock, Mail, Phone, UserRound } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { LoadingOverlay } from '@/components/BrijLoader';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { getGoogleConfig } from '@/core/auth/google-sdk';
import {
  AuthFrame,
  AppleButton,
  AuthHeading,
  CheckRow,
  Field,
  GoogleButton,
  PrimaryCta,
  Notice,
  OrDivider,
  PasswordMeter,
  OtpBoxes,
  Segmented,
} from './AuthParts';
import {
  formatCountdown,
  formatIndianMobile,
  indianMobileDigits,
  isValidEmail,
  isStandardPassword,
  isValidIndianMobile,
  OTP_LENGTH,
  RESEND_SECONDS,
  toE164India,
} from './auth-logic';
import { authService, type AuthResult } from './auth-service';

type FieldKey = 'name' | 'phone' | 'email' | 'password' | null;

function CountryPrefix() {
  const { colors } = useTheme();
  return (
    <View style={[styles.cc, { borderRightColor: colors.border }]}>
      <AppText variant="body" weight="medium">
        +91
      </AppText>
    </View>
  );
}

function PasswordEye({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const Icon = shown ? EyeOff : Eye;
  return (
    <Pressable
      onPress={onToggle}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={shown ? t('auth.hidePassword') : t('auth.showPassword')}
    >
      <Icon size={20} color={colors.textSecondary} strokeWidth={2} />
    </Pressable>
  );
}

function LinkText({ children, onPress }: { children: string; onPress: () => void }) {
  return (
    <AppText variant="body" weight="semibold" color="primary" onPress={onPress} accessibilityRole="link">
      {children}
    </AppText>
  );
}

function PrivateNote() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.privateRow}>
      <Lock size={15} color={colors.textSecondary} strokeWidth={2} />
      <AppText variant="small" color="textSecondary" align="center" style={styles.privateText}>
        {t('auth.private')}
      </AppText>
    </View>
  );
}

function useSubmitNotice() {
  const { t } = useTranslation();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Runs a call to the account service and turns its result into a plain message (never a fake success). */
  const run = async (call: () => Promise<AuthResult>): Promise<AuthResult> => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await call();
      // Closing Google's account chooser is the person's own choice, not an error: say nothing.
      if (!result.ok && result.reason !== 'cancelled') {
        const key: Record<string, string> = {
          'not-registered': 'auth.errNotRegistered',   'rate-limited': 'auth.errRateLimited', network: 'auth.errNetwork',
          'wrong-code': 'auth.errWrongCode', 'journey-open': 'auth.errJourneyOpen',
          invalid: 'auth.errPhone',
          'wrong-password': 'auth.errWrongPassword', 'email-unconfirmed': 'auth.errEmailUnconfirmed',
          'already-registered': 'auth.errEmailTaken', 'weak-password': 'auth.errPassword', 'confirm-email': 'auth.confirmEmail',
        };
        const minutes = 10;
        setNotice(t(key[result.reason] ?? 'auth.unavailable', { minutes }));
      }
      return result;
    } finally {
      setBusy(false);
    }
  };
  return { notice, busy, run, clear: () => setNotice(null) };
}

/** Google, and (on an iPhone) Apple. Apple's review rules require Apple whenever another account provider is offered. */
function SocialButtons({ run }: { run: (call: () => Promise<AuthResult>) => Promise<AuthResult> }) {
  const { t } = useTranslation();
  const router = useRouter();
  const enter = (r: AuthResult) => {
    if (r.ok) router.replace('/home' as never);
  };
  return (
    <>
      {Platform.OS === 'ios' && !getGoogleConfig() ? null : (
        <GoogleButton label={t('auth.google')} onPress={() => void run(() => authService.signInWithGoogle()).then(enter)} />
      )}
      <AppleButton onPress={() => void run(() => authService.signInWithApple()).then(enter)} />
    </>
  );
}

function SwitchTabs({ active, onChange }: { active: LoginMode; onChange: (mode: LoginMode) => void }) {
  const { t } = useTranslation();
  return (
    <Segmented
      label={t('auth.tabsLabel')}
      activeKey={active}
      options={[
        { key: 'phone', label: t('auth.tabPhone'), icon: Phone },
        { key: 'email', label: t('auth.tabEmail'), icon: Mail },
      ]}
      onChange={(key) => onChange(key === 'email' ? 'email' : 'phone')}
    />
  );
}

type LoginMode = 'phone' | 'email';

/**
 * One screen for both ways to log in. Switching tabs only swaps the form below the switch, with a
 * short cross-fade, so the banner never reloads and there is no navigation flash between two pages.
 */
function LoginScreen({ initial }: { initial: LoginMode }) {
  const { t } = useTranslation();
  const { reduced } = useMotion();
  const [mode, setMode] = useState<LoginMode>(initial);
  return (
    <AuthFrame>
      <AuthHeading title={t('auth.welcomeBack')} lead={t('auth.loginLead')} />
      <SwitchTabs active={mode} onChange={setMode} />
      <Animated.View
        key={mode}
        entering={reduced ? undefined : FadeIn.duration(180)}
        style={styles.formStack}
      >
        {mode === 'phone' ? <PhoneForm /> : <EmailForm />}
      </Animated.View>
    </AuthFrame>
  );
}

export function LoginPhoneScreen() {
  return <LoginScreen initial="phone" />;
}

export function LoginEmailScreen() {
  return <LoginScreen initial="email" />;
}

/* ------------------------------------------------------------------------------------------ */
/* Log in: phone number and one-time code                                                      */
/* ------------------------------------------------------------------------------------------ */

function PhoneForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [remember, setRemember] = useState(true);
  const [focus, setFocus] = useState<FieldKey>(null);
  const [error, setError] = useState<string | undefined>();
  const { notice, busy, run } = useSubmitNotice();

  const submit = async () => {
    const e164 = toE164India(phone);
    if (!e164) {
      setError(t('auth.errPhone'));
      return;
    }
    setError(undefined);
    const result = await run(() => authService.sendOtp(e164));
    if (result.ok) router.push({ pathname: '/verify', params: { phone: e164, remember: remember ? '1' : '0' } } as never);
  };

  return (
    <>
      <LoadingOverlay visible={busy} label={t('auth.sendingCode')} />
      <Field
        label={t('auth.mobile')}
        value={formatIndianMobile(phone)}
        onChangeText={(v) => setPhone(indianMobileDigits(v))}
        prefix={<CountryPrefix />}
        placeholder={t('auth.mobilePh')}
        keyboardType="phone-pad"
        maxLength={11}
        autoComplete="tel"
        textContentType="telephoneNumber"
        error={error}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        focused={focus === 'phone'}
        onFocus={() => setFocus('phone')}
        onBlur={() => setFocus(null)}
      />
      <CheckRow checked={remember} onToggle={() => setRemember((v) => !v)} accessibilityLabel={t('auth.remember')}>
        <AppText variant="small">{t('auth.remember')}</AppText>
      </CheckRow>
      {notice ? <Notice text={notice} /> : null}
      <AppText variant="small" color="textSecondary">{t('auth.otpWhatsapp')}</AppText>
      <PrimaryCta label={t('auth.sendOtp')} onPress={() => void submit()} loading={busy} />
      <OrDivider label={t('auth.or')} />
      <SocialButtons run={run} />
      <View style={styles.footRow}>
        <AppText variant="body" color="textSecondary">
          {t('auth.newHere')}{' '}
        </AppText>
        <LinkText onPress={() => router.push('/signup' as never)}>{t('auth.createLink')}</LinkText>
      </View>
      <PrivateNote />
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Log in: email and password                                                                  */
/* ------------------------------------------------------------------------------------------ */

function EmailForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [remember, setRemember] = useState(true);
  const [focus, setFocus] = useState<FieldKey>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const { notice, busy, run } = useSubmitNotice();

  const submit = async () => {
    const next: { email?: string; password?: string } = {};
    if (!isValidEmail(email)) next.email = t('auth.errEmail');
    if (password.length === 0) next.password = t('auth.errPassword');
    setErrors(next);
    if (next.email || next.password) return;
    const result = await run(() => authService.signInWithEmail(email.trim(), password, remember));
    if (result.ok) router.replace('/home' as never);
  };

  const forgot = () => {
    if (!isValidEmail(email)) {
      setErrors({ email: t('auth.errEmail') });
      return;
    }
    setErrors({});
    void run(() => authService.requestPasswordReset(email.trim())).then((r) => {
      if (r.ok) router.push({ pathname: '/reset-password', params: { email: email.trim() } } as never);
    });
  };

  return (
    <>
      <LoadingOverlay visible={busy} label={t('auth.pleaseWait')} />
      <Field
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        icon={Mail}
        placeholder="name@example.com"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        error={errors.email}
        returnKeyType="next"
        focused={focus === 'email'}
        onFocus={() => setFocus('email')}
        onBlur={() => setFocus(null)}
      />
      <Field
        label={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        icon={Lock}
        placeholder={t('auth.passwordPh')}
        secureTextEntry={!shown}
        autoComplete="current-password"
        textContentType="password"
        trailing={<PasswordEye shown={shown} onToggle={() => setShown((v) => !v)} />}
        error={errors.password}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        focused={focus === 'password'}
        onFocus={() => setFocus('password')}
        onBlur={() => setFocus(null)}
      />
      <View style={styles.rememberRow}>
        <View style={styles.rememberLeft}>
          <CheckRow checked={remember} onToggle={() => setRemember((v) => !v)} accessibilityLabel={t('auth.remember')}>
            <AppText variant="small">{t('auth.remember')}</AppText>
          </CheckRow>
        </View>
        <AppText variant="small" weight="medium" color="primary" onPress={forgot} accessibilityRole="link" style={styles.forgot}>
          {t('auth.forgot')}
        </AppText>
      </View>
      {notice ? <Notice text={notice} /> : null}
      <PrimaryCta label={t('auth.logIn')} onPress={() => void submit()} loading={busy} />
      <OrDivider label={t('auth.or')} />
      <SocialButtons run={run} />
      <View style={styles.footRow}>
        <AppText variant="body" color="textSecondary">
          {t('auth.newHere')}{' '}
        </AppText>
        <LinkText onPress={() => router.push('/signup' as never)}>{t('auth.createLink')}</LinkText>
      </View>
      <PrivateNote />
    </>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Enter the six-digit code (reached only after a code was really sent)                        */
/* ------------------------------------------------------------------------------------------ */

export function VerifyCodeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string; remember?: string; mode?: string; name?: string }>();
  const isSignup = params.mode === 'signup' && typeof params.name === 'string' && params.name.length > 0;
  const profile = isSignup ? { name: params.name as string } : undefined;
  const remember = params.remember !== '0';
  const phone = typeof params.phone === 'string' ? params.phone : '';
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [left, setLeft] = useState(RESEND_SECONDS);
  const { notice, busy, run } = useSubmitNotice();

  useEffect(() => {
    if (left <= 0) return undefined;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const submit = async () => {
    if (code.length !== OTP_LENGTH) {
      setError(t('auth.errCode'));
      return;
    }
    setError(undefined);
    const result = await run(() => authService.verifyOtp(phone, code, remember, profile));
    if (result.ok) router.replace('/home' as never);
  };

  const shownPhone = phone.startsWith('+91') ? `+91 ${formatIndianMobile(phone.slice(3))}` : phone;
  const resend = () => {
    setLeft(RESEND_SECONDS);
    void run(() => authService.sendOtp(phone, isSignup ? 'signup' : 'login'));
  };

  return (
    <AuthFrame>
      <LoadingOverlay visible={busy} label={t('auth.verifying')} />
      <AuthHeading title={t('auth.codeTitle')} lead={t('auth.codeLead', { phone: shownPhone })} />
      <OtpBoxes value={code} onChange={setCode} label={t('auth.codeLabel')} error={error} />
      <View style={styles.center}>
        {left > 0 ? (
          <AppText variant="body" color="textSecondary" align="center">
            {t('auth.resendIn', { time: formatCountdown(left) })}
          </AppText>
        ) : (
          <LinkText onPress={resend}>{t('auth.resend')}</LinkText>
        )}
      </View>
      {notice ? <Notice text={notice} /> : null}
      <PrimaryCta label={t('auth.verify')} onPress={() => void submit()} loading={busy} />
      <View style={styles.center}>
        <LinkText onPress={() => router.replace('/login' as never)}>{t('auth.changeNumber')}</LinkText>
      </View>
    </AuthFrame>
  );
}


export function SignupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>('phone');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [agree, setAgree] = useState(false);
  const [focus, setFocus] = useState<FieldKey>(null);
  const [errors, setErrors] = useState<Partial<Record<'name' | 'phone' | 'email' | 'password' | 'terms', string>>>({});
  const { notice, busy, run } = useSubmitNotice();

  const submit = async () => {
    const next: typeof errors = {};
    if (name.trim().length === 0) next.name = t('auth.errName');
    if (mode === 'phone' && !isValidIndianMobile(phone)) next.phone = t('auth.errPhone');
    if (mode === 'email' && !isValidEmail(email)) next.email = t('auth.errEmail');
    if (mode === 'email' && !isStandardPassword(password)) next.password = t('auth.passwordRules');
    if (!agree) next.terms = t('auth.errTerms');
    setErrors(next);
    if (mode === 'email') {
      if (Object.keys(next).length > 0) return;
      const created = await run(() => authService.signUpWithEmail(email.trim(), password, name));
      if (created.ok) router.replace('/home' as never);
      return;
    }
    const e164 = toE164India(phone);
    if (Object.keys(next).length > 0 || !e164) return;
    const result = await run(() => authService.sendOtp(e164, 'signup'));
    if (result.ok) {
      router.push({
        pathname: '/verify',
        params: { phone: e164, remember: '1', mode: 'signup', name: name.trim() },
      } as never);
    }
  };

  return (
    <AuthFrame>
      <LoadingOverlay visible={busy} label={t('auth.sendingCode')} />
      <AuthHeading title={t('auth.signupTitle')} lead={t('auth.signupLead')} />
      <SwitchTabs active={mode} onChange={(m) => { setMode(m); setErrors({}); }} />
      <Field
        label={t('auth.fullName')}
        value={name}
        onChangeText={setName}
        icon={UserRound}
        placeholder={t('auth.namePh')}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        error={errors.name}
        returnKeyType="next"
        focused={focus === 'name'}
        onFocus={() => setFocus('name')}
        onBlur={() => setFocus(null)}
      />
      {mode === 'email' ? (
        <>
          <Field
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            icon={Mail}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            error={errors.email}
            returnKeyType="next"
            focused={focus === 'email'}
            onFocus={() => setFocus('email')}
            onBlur={() => setFocus(null)}
          />
          <Field
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            icon={Lock}
            placeholder={t('auth.passwordNewPh')}
            secureTextEntry={!shown}
            autoComplete="new-password"
            textContentType="newPassword"
            trailing={<PasswordEye shown={shown} onToggle={() => setShown((v) => !v)} />}
            error={errors.password}
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
            focused={focus === 'password'}
            onFocus={() => setFocus('password')}
            onBlur={() => setFocus(null)}
          />
          <PasswordMeter password={password} />
        </>
      ) : (
      <Field
        label={t('auth.mobile')}
        value={formatIndianMobile(phone)}
        onChangeText={(v) => setPhone(indianMobileDigits(v))}
        prefix={<CountryPrefix />}
        placeholder={t('auth.mobilePh')}
        keyboardType="phone-pad"
        maxLength={11}
        autoComplete="tel"
        textContentType="telephoneNumber"
        error={errors.phone}
        focused={focus === 'phone'}
        onFocus={() => setFocus('phone')}
        onBlur={() => setFocus(null)}
      />
      )}
      <View style={styles.termsBox}>
        <CheckRow checked={agree} onToggle={() => setAgree((v) => !v)} size={22} accessibilityLabel={`${t('auth.agreeStart')} ${t('auth.terms')} ${t('auth.agreeAnd')} ${t('auth.privacyPolicy')}`}>
          <AppText variant="small" color="textSecondary">
            {t('auth.agreeStart')}{' '}
            <AppText variant="small" weight="semibold" color="primary">
              {t('auth.terms')}
            </AppText>{' '}
            {t('auth.agreeAnd')}{' '}
            <AppText variant="small" weight="semibold" color="primary">
              {t('auth.privacyPolicy')}
            </AppText>
            .
          </AppText>
        </CheckRow>
        {errors.terms ? (
          <AppText variant="small" color="error" accessibilityLiveRegion="polite">
            {errors.terms}
          </AppText>
        ) : null}
      </View>
      {notice ? <Notice text={notice} /> : null}
      <PrimaryCta label={t('auth.createAccount')} onPress={() => void submit()} loading={busy} />
      <OrDivider label={t('auth.or')} />
      <SocialButtons run={run} />
      <View style={styles.footRow}>
        <AppText variant="body" color="textSecondary">
          {t('auth.haveAccount')}{' '}
        </AppText>
        <LinkText onPress={() => router.replace('/login' as never)}>{t('auth.logInLink')}</LinkText>
      </View>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  formStack: { gap: 14 },
  cc: { paddingRight: 10, borderRightWidth: 1.5, minHeight: 28, justifyContent: 'center' },
  rememberLeft: { flex: 1 },
  forgot: { flexShrink: 0 },
  rememberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  footRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  privateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  privateText: { flexShrink: 1 },
  center: { alignItems: 'center' },
  meterBox: { marginTop: 8, gap: 6, paddingHorizontal: 4 },
  meter: { flexDirection: 'row', gap: 6 },
  meterBar: { flex: 1, height: 4, borderRadius: 2 },
  meterHint: {},
  termsBox: { gap: 6 },
});

/* ------------------------------------------------------------------------------------------ */
/* Forgot password: the code from the recovery email, then a new password                      */
/* ------------------------------------------------------------------------------------------ */

export function ResetPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [focus, setFocus] = useState<FieldKey>(null);
  const [errors, setErrors] = useState<{ code?: string; password?: string }>({});
  const { notice, busy, run } = useSubmitNotice();

  const submit = async () => {
    const next: typeof errors = {};
    if (code.length !== OTP_LENGTH) next.code = t('auth.errCode');
    if (!isStandardPassword(password)) next.password = t('auth.passwordRules');
    setErrors(next);
    if (next.code || next.password) return;
    const result = await run(() => authService.resetPassword(email, code, password));
    if (result.ok) router.replace('/home' as never);
  };

  return (
    <AuthFrame>
      <LoadingOverlay visible={busy} label={t('auth.pleaseWait')} />
      <AuthHeading title={t('auth.resetTitle')} lead={t('auth.resetLead', { email })} />
      <OtpBoxes value={code} onChange={setCode} label={t('auth.codeLabel')} error={errors.code} />
      <Field
        label={t('auth.newPassword')}
        value={password}
        onChangeText={setPassword}
        icon={Lock}
        placeholder={t('auth.passwordNewPh')}
        secureTextEntry={!shown}
        autoComplete="new-password"
        textContentType="newPassword"
        trailing={<PasswordEye shown={shown} onToggle={() => setShown((v) => !v)} />}
        error={errors.password}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        focused={focus === 'password'}
        onFocus={() => setFocus('password')}
        onBlur={() => setFocus(null)}
      />
      <PasswordMeter password={password} />
      {notice ? <Notice text={notice} /> : null}
      <PrimaryCta label={t('auth.resetCta')} onPress={() => void submit()} loading={busy} />
      <View style={styles.center}>
        <LinkText onPress={() => void run(() => authService.requestPasswordReset(email))}>{t('auth.resend')}</LinkText>
      </View>
    </AuthFrame>
  );
}
