import { type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

/** Entrance: the block rises and fades in once, staggered by `delay` ms. Stops entirely under reduced motion (see global-css). */
export function Reveal({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View {...({ dataSet: { mb: 'rise' } } as object)} style={[{ animationDelay: `${delay}ms` } as never, style]}>
      {children}
    </View>
  );
}
