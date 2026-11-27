import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { haptic } from '@/core/haptics';
import { useMotion } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

const TRACK_W = 50;
const TRACK_H = 30;
const THUMB = 24;
const PAD = 3;

interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Required: a switch without a spoken label is unusable with a screen reader. */
  accessibilityLabel: string;
  disabled?: boolean;
}

/** Themed animated switch. State is announced and shown by position, not by colour alone. */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled }: ToggleProps) {
  const { colors } = useTheme();
  const { reduced, spring } = useMotion();

  const progress = useSharedValue(value ? 1 : 0);
  const thumbX = useSharedValue(value ? 1 : 0);

  // Explicit, not inferred: drive both shared values whenever the switch (or reduced motion) changes.
  useEffect(() => {
    const target = value ? 1 : 0;
    progress.set(reduced ? target : withTiming(target, { duration: 180 }));
    thumbX.set(reduced ? target : withSpring(target, spring));
    // `spring` is a stable constant object from useMotion()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduced]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.border, colors.primary]),
  }));
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value * (TRACK_W - THUMB - PAD * 2) }],
  }));

  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        haptic.selection();
        onValueChange(!value);
      }}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={[
          { width: TRACK_W, height: TRACK_H, borderRadius: TRACK_H / 2, padding: PAD },
          track,
        ]}
      >
        <Animated.View
          style={[
            {
              width: THUMB,
              height: THUMB,
              borderRadius: THUMB / 2,
              backgroundColor: colors.onPrimary,
              shadowColor: colors.text,
              shadowOpacity: 0.2,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 1 },
              elevation: 2,
            },
            thumb,
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}
