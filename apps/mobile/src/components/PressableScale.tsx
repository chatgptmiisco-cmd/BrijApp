import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { haptic } from '@/core/haptics';
import { useMotion } from '@/theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed. Skipped entirely when the OS reduces motion. */
  scaleTo?: number;
  /** Fire a light haptic on press (respects the user's touch-feedback setting). */
  feedback?: boolean;
}

/** Spring-based press feedback used by every tappable surface. */
export function PressableScale({
  scaleTo = 0.97,
  feedback = false,
  onPressIn,
  onPressOut,
  onPress,
  style,
  disabled,
  ...rest
}: PressableScaleProps) {
  const { reduced, spring } = useMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        if (!reduced) scale.set(withSpring(scaleTo, spring));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) scale.set(withSpring(1, spring));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (feedback) haptic.light();
        onPress?.(e);
      }}
      style={[style, animated]}
    />
  );
}
