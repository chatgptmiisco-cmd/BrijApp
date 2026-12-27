import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from './Panel';

export interface WebColumn<T> {
  readonly key: string;
  readonly header: string;
  readonly flex?: number;
  readonly render: (row: T) => ReactNode;
}

/** Simple data table in a panel (semantic table roles). Rows hover-highlight; use it for lists of records on wide screens. */
export function WebTable<T>({ columns, rows, rowKey }: { columns: readonly WebColumn<T>[]; rows: readonly T[]; rowKey: (row: T) => string }) {
  const { colors } = useTheme();
  return (
    <Panel padding={0} style={styles.panel}>
      <View role="table">
        <View role="row" style={[styles.row, styles.head, { borderBottomColor: colors.separator, backgroundColor: colors.primarySoft }]}>
          {columns.map((c) => (
            <View key={c.key} role="columnheader" style={{ flex: c.flex ?? 1 }}>
              <AppText variant="caption" weight="bold" color="textSecondary">{c.header}</AppText>
            </View>
          ))}
        </View>
        {rows.map((r) => (
          <View key={rowKey(r)} role="row" style={[styles.row, { borderBottomColor: colors.separator }]}>
            {columns.map((c) => (
              <View key={c.key} role="cell" style={{ flex: c.flex ?? 1 }}>{c.render(r)}</View>
            ))}
          </View>
        ))}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  head: { paddingVertical: 12 },
});
