import { Platform } from 'react-native';
import { useMemo } from 'react';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';

export const MALA_BEADS = 108;

interface MalaRingProps {
  size: number;
  /** Beads chanted in the current round, 0..107. */
  done: number;
  /** Colour of the chanted beads (a name's own colour); the theme's primary when not given. */
  litColor?: string;
  /** A finished mala: every bead gold. */
  gold?: boolean;
}

/**
 * A mala drawn as 108 beads around a circle. Chanted beads are filled with the primary colour,
 * remaining beads are quiet, the current bead is ringed, and the larger gold bead at the top is the
 * head (sumeru) bead where each round begins. Purely a picture of the count: it carries no state.
 */
export function MalaRing({ size, done, litColor, gold: finished = false }: MalaRingProps) {
  const { colors, isDark } = useTheme();
  const gold = isDark ? '#D3B678' : '#C9A45C';
  const centre = size / 2;
  const radius = centre - 12;

  const beads = useMemo(
    () =>
      Array.from({ length: MALA_BEADS }, (_, i) => {
        const angle = (-90 + (i * 360) / MALA_BEADS) * (Math.PI / 180);
        return { i, x: centre + radius * Math.cos(angle), y: centre + radius * Math.sin(angle) };
      }),
    [centre, radius],
  );

  const lit = litColor ?? colors.primary;
  const current = Math.min(done, MALA_BEADS - 1);
  return (
    <Svg width={size} height={size} accessible={Platform.OS === 'web' ? undefined : false} {...(Platform.OS === 'web' ? {} : { importantForAccessibility: 'no-hide-descendants' as const })}>
      {beads.map(({ i, x, y }) => {
        if (finished) return <Circle key={i} cx={x} cy={y} r={3.4} fill="#E0B454" />;
        const chanted = i < done;
        const isCurrent = i === current;
        return (
          <Circle
            key={i}
            cx={x}
            cy={y}
            r={isCurrent ? 4.6 : chanted ? 3.2 : 2.3}
            fill={chanted || isCurrent ? lit : colors.accent}
            opacity={chanted || isCurrent ? 1 : 0.5}
          />
        );
      })}
      <Circle cx={centre} cy={centre - radius - 9} r={5.5} fill={gold} />
      {finished ? null : <Circle cx={beads[current]?.x ?? centre} cy={beads[current]?.y ?? centre} r={7} fill="none" stroke={gold} strokeWidth={1.6} />}
    </Svg>
  );
}
