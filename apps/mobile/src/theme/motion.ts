import { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { motion } from '@mera-braj/design-tokens';

/**
 * Motion policy: animations communicate meaning and never block critical work. When the OS
 * "reduce motion" setting is on, durations collapse to 0 and springs are skipped.
 */
export function useMotion() {
  const reduced = useReducedMotion();
  return {
    reduced,
    /** Duration in ms for a named token, or 0 when motion is reduced. */
    duration: (token: keyof typeof motion): number => (reduced ? 0 : motion[token]),
    spring: { damping: 18, stiffness: 220, mass: 0.8 } as const,
  };
}

/**
 * Staggered card entrance. Returns a function `(index) => entering animation`, or `undefined` when
 * the OS reduces motion, so list items simply appear. Index is capped so long lists never wait.
 */
export function useEntering() {
  const { reduced } = useMotion();
  return (index = 0) =>
    reduced ? undefined : FadeInDown.duration(320).delay(Math.min(index, 8) * 55);
}
