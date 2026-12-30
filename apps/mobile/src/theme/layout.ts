import { useWindowDimensions, type ViewStyle } from 'react-native';

/** Windows at least this wide (iPad, or a phone in landscape on a large device) get the tablet layout. */
export const TABLET_MIN_WIDTH = 768;
/** The reading column on a tablet: backgrounds still run edge to edge, content stays a comfortable width. */
export const TABLET_CONTENT_MAX_WIDTH = 760;

/** Centres content in a column on wide windows and leaves phones untouched. */
export function useColumnStyle(maxWidth: number = TABLET_CONTENT_MAX_WIDTH): ViewStyle | undefined {
  const { width } = useWindowDimensions();
  return width >= TABLET_MIN_WIDTH ? { width: '100%', maxWidth, alignSelf: 'center' } : undefined;
}
