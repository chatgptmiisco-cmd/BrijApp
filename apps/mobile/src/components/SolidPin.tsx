import { Platform } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { mix } from '@mera-braj/design-tokens';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Solid maroon location pin with a small cut-out circle (the reference icon). `hole` is the colour of the
 * surface behind it so the circle reads as a cut-out. Decorative: hidden from screen readers.
 */
export function SolidPin({ size = 24, hole }: { size?: number; hole: string }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={Platform.OS === 'web' ? undefined : false}>
      <Path
        d="M12 1.8C7.7 1.8 4.4 5.1 4.4 9.3c0 5.6 6.2 11.6 7 12.4.3.3.9.3 1.2 0 .8-.8 7-6.8 7-12.4 0-4.2-3.3-7.5-7.6-7.5z"
        fill={mix(colors.primary, '#000000', 0.25)}
      />
      <Circle cx={12} cy={9.4} r={3} fill={hole} />
    </Svg>
  );
}
