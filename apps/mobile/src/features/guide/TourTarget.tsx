import { useEffect, useRef, type ReactNode } from 'react';
import { View, type HostInstance, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { notifyTargetTouched, registerTarget } from './target-registry';

interface TourTargetProps {
  /** Unique id a tour step points at, e.g. `home.seva`. */
  id: string;
  children?: ReactNode;
  /** Use 'none' for an invisible marker that must not take touches. */
  pointerEvents?: ViewProps['pointerEvents'];
  /** Give the wrapper the layout the wrapped control had (for example `{ flex: 1 }` inside a row). */
  style?: StyleProp<ViewStyle>;
}

/**
 * Marks a control so a guide can spotlight it. It adds no visuals and does not change touches: the wrapped control still receives
 * every tap itself, and the wrapper only notices that the control was touched (so an "interactive" step can move on).
 */
export function TourTarget({ id, children, style, pointerEvents }: TourTargetProps) {
  const ref = useRef<HostInstance>(null);
  useEffect(() => registerTarget(id, ref), [id]);
  return (
    <View ref={ref} collapsable={false} pointerEvents={pointerEvents} style={style} onTouchEnd={() => notifyTargetTouched(id)}>
      {children}
    </View>
  );
}
