import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { useBreakpoint } from './breakpoints';

/**
 * Master-detail frame. From tablet width the list sits in a left rail and the detail beside it (each scrolls on its own
 * when `fixedHeight` is set); on phones only one pane shows: the detail when `showDetail`, otherwise the list.
 */
export function WebListDetail({
  list,
  detail,
  showDetail = true,
  listWidth = 380,
  fixedHeight,
}: {
  list: ReactNode;
  detail: ReactNode;
  showDetail?: boolean;
  listWidth?: number;
  /** Total height of both panes in px; omit to let the page scroll. */
  fixedHeight?: number;
}) {
  const { colors } = useTheme();
  const { isMobile } = useBreakpoint();
  if (isMobile) return <View>{showDetail ? detail : list}</View>;
  const scroll = fixedHeight ? ({ height: fixedHeight, overflowY: 'auto' } as never) : null;
  return (
    <View style={styles.row}>
      <View style={[styles.list, { width: listWidth, borderRightColor: colors.separator }, scroll]}>{list}</View>
      <View style={[styles.detail, scroll]}>{detail}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  list: { flexShrink: 0, paddingRight: 4 },
  detail: { flex: 1, minWidth: 0 },
});
