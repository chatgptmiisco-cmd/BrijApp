import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

type Tone = 'info' | 'success' | 'error';
interface ToastMessage {
  id: number;
  text: string;
  tone: Tone;
}

interface ToastApi {
  /** Show a short message. Only call after a durable state change (never "saved" before commit). */
  show: (text: string, tone?: Tone) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
const DURATION_MS = 3500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<ToastMessage | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const show = useCallback((text: string, tone: Tone = 'info') => {
    if (timer.current) clearTimeout(timer.current);
    counter.current += 1;
    setMessage({ id: counter.current, text, tone });
    timer.current = setTimeout(() => setMessage(null), DURATION_MS);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const api = useMemo<ToastApi>(() => ({ show }), [show]);
  const accent =
    message?.tone === 'error'
      ? colors.error
      : message?.tone === 'success'
        ? colors.success
        : colors.primary;

  return (
    <ToastContext.Provider value={api}>
      {children}
      {message ? (
        <Animated.View
          key={message.id}
          entering={FadeInDown.duration(200)}
          exiting={FadeOutDown.duration(150)}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          pointerEvents="none"
          style={[
            styles.toast,
            { bottom: insets.bottom + 96, backgroundColor: colors.card, borderColor: accent },
          ]}
        >
          <AppText weight="semibold">{message.text}</AppText>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
});
