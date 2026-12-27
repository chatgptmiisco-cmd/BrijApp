import { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GOLD_LINE } from '@/theme/devotional';

/**
 * Temple-arch frame, the web identity's recurring motif: a tall window with a rounded top, a fine gold ring and
 * a second offset ring. The three modules each place a different picture inside the same frame.
 */
export function Arch({ width, height, children, style }: { width: number; height: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const r = width / 2;
  return (
    <View style={[{ width: width + 28, height: height + 28 }, style]}>
      <View style={[styles.ring, { borderTopLeftRadius: r + 14, borderTopRightRadius: r + 14 }]} />
      <View style={[styles.window, { width, height, borderTopLeftRadius: r, borderTopRightRadius: r, left: 14, top: 14 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { ...{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, borderWidth: 1.5, borderColor: GOLD_LINE, opacity: 0.7, borderBottomWidth: 0 },
  window: { position: 'absolute', overflow: 'hidden', borderWidth: 3, borderColor: GOLD_LINE, borderBottomWidth: 0, backgroundColor: 'rgba(0,0,0,0.2)' },
});
