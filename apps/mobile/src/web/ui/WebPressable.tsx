import { forwardRef, useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export interface InteractionState {
  hovered: boolean;
  focused: boolean;
  pressed: boolean;
}

export interface WebPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle> | ((state: InteractionState) => StyleProp<ViewStyle>);
}

/**
 * Pressable with hover and keyboard-focus state, resolved into a plain style array. A plain array
 * (not a style function) is what lets it sit under an `expo-router` `<Link asChild>`, which merges
 * the child's props. Every interactive web control is built on this.
 */
export const WebPressable = forwardRef<never, WebPressableProps>(function WebPressable({ style, onHoverIn, onHoverOut, onFocus, onBlur, ...rest }, ref) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const resolved = typeof style === 'function' ? style({ hovered, focused, pressed }) : style;
  return (
    <Pressable
      {...rest}
      ref={ref as never}
      onHoverIn={(e) => {
        setHovered(true);
        onHoverIn?.(e);
      }}
      onHoverOut={(e) => {
        setHovered(false);
        onHoverOut?.(e);
      }}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      onPressIn={(e) => {
        setPressed(true);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        rest.onPressOut?.(e);
      }}
      style={resolved}
    />
  );
});
