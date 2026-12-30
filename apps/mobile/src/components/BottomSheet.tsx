import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useMotion } from '@/theme/motion';
import { useColumnStyle } from '@/theme/layout';
import { useTheme } from '@/theme/ThemeProvider';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

const DISMISS_DISTANCE = 90;
const DISMISS_VELOCITY = 900;

/**
 * Modal bottom sheet: scrim fades, sheet springs up, drag the handle (or the sheet) down or tap the
 * scrim / press Android back to close. Motion collapses when the OS reduces motion. Content stays
 * mounted until the close animation ends.
 */
export function BottomSheet({ visible, onClose, title, children }: BottomSheetProps) {
  const { colors } = useTheme();
  const { reduced, spring, duration } = useMotion();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const column = useColumnStyle(640);

  const [mounted, setMounted] = useState(visible);
  const [prevVisible, setPrevVisible] = useState(visible);
  // Adjust state during render (the React-recommended pattern) instead of inside an effect: mount as
  // soon as the sheet is asked to show; it unmounts only after the close animation has finished.
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setMounted(true);
  }

  const translateY = useSharedValue(screenHeight);
  const backdrop = useSharedValue(0);

  const unmount = useCallback(() => setMounted(false), []);

  useEffect(() => {
    if (visible) {
      backdrop.set(withTiming(1, { duration: duration('base') }));
      translateY.set(reduced ? 0 : withSpring(0, spring));
    } else {
      backdrop.set(withTiming(0, { duration: duration('fast') }));
      translateY.set(
        withTiming(screenHeight, { duration: duration('base') }, (finished) => {
          if (finished) runOnJS(unmount)();
        }),
      );
    }
    // Only the open/closed flip should (re)start the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mounted]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      translateY.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        runOnJS(onClose)();
      } else {
        translateY.set(withSpring(0, spring));
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, scrimStyle]}>
          <Pressable
            style={styles.fill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={title ?? 'Close'}
          />
        </Animated.View>
        <KeyboardAvoidingView pointerEvents="box-none" behavior="padding" style={styles.bottom}>
          <GestureDetector gesture={pan}>
            <Animated.View
              accessibilityViewIsModal
              style={[
                styles.sheet,
                { backgroundColor: colors.card, paddingBottom: insets.bottom + spacing.lg },
                sheetStyle,
                column,
              ]}
            >
              <View style={[styles.handle, { backgroundColor: colors.border }]} />
              {title ? (
                <AppText variant="subtitle" accessibilityRole="header" style={styles.title}>
                  {title}
                </AppText>
              ) : null}
              {children}
            </Animated.View>
          </GestureDetector>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bottom: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.xs,
  },
  title: { marginTop: spacing.xs },
});
