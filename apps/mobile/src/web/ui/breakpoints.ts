import { useWindowDimensions } from 'react-native';

/** Web layout classes. Widths are CSS px of the browser viewport. */
export type Breakpoint = 'mobile' | 'tablet' | 'desktop' | 'wide';

export const BREAKPOINTS = { tablet: 768, desktop: 1100, wide: 1440 } as const;

export function breakpointFor(width: number): Breakpoint {
  if (width >= BREAKPOINTS.wide) return 'wide';
  if (width >= BREAKPOINTS.desktop) return 'desktop';
  if (width >= BREAKPOINTS.tablet) return 'tablet';
  return 'mobile';
}

export function useBreakpoint() {
  const { width, height } = useWindowDimensions();
  const bp = breakpointFor(width);
  return {
    bp,
    width,
    height,
    isMobile: bp === 'mobile',
    isTablet: bp === 'tablet',
    /** Two-column and wider layouts. */
    isWide: bp === 'desktop' || bp === 'wide',
    /** Number of columns for card grids. */
    columns: bp === 'wide' ? 4 : bp === 'desktop' ? 3 : bp === 'tablet' ? 2 : 1,
  };
}

/** Width of the readable content column for each class. */
export const CONTENT_MAX = 1280;
export const NARROW_MAX = 780;
