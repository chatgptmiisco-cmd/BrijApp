import { useLocalSearchParams, useRouter } from 'expo-router';
import { Eye, EyeOff, Lock, Mail, Phone, UserRound } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { mix } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import {
  AuthFrame,
  AuthHeading,
  CheckRow,
  Field,
  GoogleButton,
  GradientButton,
  Notice,
  OrDivider,
  OtpBoxes,
  Segmented,
} from './AuthParts';
import {
  formatCountdown,
  formatIndianMobile,
  indianMobileDigits,
  isValidEmail,
  isValidIndianMobile,
  MIN_PASSWORD_LENGTH,
  OTP_LENGTH,
  passwordStrength,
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
      if (!result.ok) setNotice(t('auth.unavailable'));
      return result;
    } finally {
      setBusy(false);
    }
  };
  return { notice, busy, run, clear: () => setNotice(null) };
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
    if (result.ok) router.push({ pathname: '/verify', params: { phone: e164 } } as never);
  };

  return (
    <>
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
      <GradientButton label={t('auth.sendOtp')} onPress={() => void submit()} loading={busy} />
      <OrDivider label={t('auth.or')} />
      <GoogleButton label={t('auth.google')} onPress={() => void run(() => authService.signInWithGoogle())} />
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
    if (password.length < MIN_PASSWORD_LENGTH) next.password = t('auth.errPassword');
    setErrors(next);
    if (next.email || next.password) return;
    await run(() => authService.signInWithEmail(email.trim(), password));
  };

  const forgot = () => {
    if (!isValidEmail(email)) {
      setErrors({ email: t('auth.errEmail') });
      return;
    }
    setErrors({});
    void run(() => authService.requestPasswordReset(email.trim()));
  };

  return (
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
      <GradientButton label={t('auth.logIn')} onPress={() => void submit()} loading={busy} />
      <OrDivider label={t('auth.or')} />
      <GoogleButton label={t('auth.google')} onPress={() => void run(() => authService.signInWithGoogle())} />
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
  const params = useLocalSearchParams<{ phone?: string }>();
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
    await run(() => authService.verifyOtp(phone, code));
  };

  const shownPhone = phone.startsWith('+91') ? `+91 ${formatIndianMobile(phone.slice(3))}` : phone;
  const resend = () => {
    setLeft(RESEND_SECONDS);
    void run(() => authService.sendOtp(phone));
  };

  return (
    <AuthFrame>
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
      <GradientButton label={t('auth.verify')} onPress={() => void submit()} loading={busy} />
      <View style={styles.center}>
        <LinkText onPress={() => router.replace('/login' as never)}>{t('auth.changeNumber')}</LinkText>
      </View>
    </AuthFrame>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Sign up: name, mobile number, optional email, password                                      */
/* ------------------------------------------------------------------------------------------ */

function StrengthMeter({ password }: { password: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const level = passwordStrength(password);
  const fill = '#B88A2E';
  const hint = level >= 4 ? t('auth.strengthStrong') : level >= 2 ? t('auth.strengthOk') : t('auth.strengthWeak');
  return (
    <View style={styles.meterBox}>
      <View style={styles.meter} accessible accessibilityLabel={hint}>
        {[1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={[styles.meterBar, { backgroundColor: i <= level ? fill : mix(colors.border, colors.background, 0.3) }]}
          />
        ))}
      </View>
      {password.length > 0 ? (
        <AppText variant="small" color="textSecondary" style={styles.meterHint}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export function SignupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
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
    if (!isValidIndianMobile(phone)) next.phone = t('auth.errPhone');
    if (email.trim().length > 0 && !isValidEmail(email)) next.email = t('auth.errEmail');
    if (password.length < MIN_PASSWORD_LENGTH) next.password = t('auth.errPassword');
    if (!agree) next.terms = t('auth.errTerms');
    setErrors(next);
    const e164 = toE164India(phone);
    if (Object.keys(next).length > 0 || !e164) return;
    await run(() => authService.signUp({ name: name.trim(), e164Phone: e164, email: email.trim(), password }));
  };

  const openPrivacy = () => router.push('/settings/privacy' as never);

  return (
    <AuthFrame>
      <AuthHeading title={t('auth.signupTitle')} lead={t('auth.signupLead')} />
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
      <Field
        label={t('auth.email')}
        tag={t('auth.optional')}
        value={email}
        onChangeText={setEmail}
        icon={Mail}
        placeholder="name@example.com"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        error={errors.email}
        focused={focus === 'email'}
        onFocus={() => setFocus('email')}
        onBlur={() => setFocus(null)}
      />
      <View>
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
          focused={focus === 'password'}
          onFocus={() => setFocus('password')}
          onBlur={() => setFocus(null)}
        />
        <StrengthMeter password={password} />
      </View>
      <View style={styles.termsBox}>
        <CheckRow checked={agree} onToggle={() => setAgree((v) => !v)} size={22} accessibilityLabel={`${t('auth.agreeStart')} ${t('auth.terms')} ${t('auth.agreeAnd')} ${t('auth.privacyPolicy')}`}>
          <AppText variant="small" color="textSecondary">
            {t('auth.agreeStart')}{' '}
            <AppText variant="small" weight="semibold" color="primary" onPress={openPrivacy} accessibilityRole="link">
              {t('auth.terms')}
            </AppText>{' '}
            {t('auth.agreeAnd')}{' '}
            <AppText variant="small" weight="semibold" color="primary" onPress={openPrivacy} accessibilityRole="link">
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
      <GradientButton label={t('auth.createAccount')} onPress={() => void submit()} loading={busy} />
      <OrDivider label={t('auth.or')} />
      <GoogleButton label={t('auth.google')} onPress={() => void run(() => authService.signInWithGoogle())} />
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
