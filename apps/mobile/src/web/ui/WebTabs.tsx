import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { WebPressable } from './WebPressable';

export interface WebTabItem<K extends string> {
  readonly key: K;
  readonly label: string;
  /** Small count shown beside the label. */
  readonly count?: number;
}

/** Underlined tab strip (desktop pattern). Arrow keys move between tabs; the active tab is `aria-selected`. */
export function WebTabs<K extends string>({ items, value, onChange }: { items: readonly WebTabItem<K>[]; value: K; onChange: (key: K) => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.strip, { borderBottomColor: colors.separator }]}>
      {items.map((item, i) => {
        const active = item.key === value;
        return (
          <WebPressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(item.key)}
            onKeyDown={((e: { key: string }) => {
              const next = e.key === 'ArrowRight' ? items[i + 1] : e.key === 'ArrowLeft' ? items[i - 1] : undefined;
              if (next) onChange(next.key);
            }) as never}
            style={({ hovered, focused }) => [
              styles.tab,
              { borderBottomColor: active ? colors.primary : 'transparent' },
              hovered && !active && { backgroundColor: colors.primarySoft },
              focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: -2 } as never),
            ]}
          >
            <AppText variant="button" weight={active ? 'bold' : 'medium'} color={active ? 'primary' : 'textSecondary'}>
              {item.label}
            </AppText>
            {item.count !== undefined ? (
              <AppText variant="caption" weight="bold" color="textSecondary">{item.count}</AppText>
            ) : null}
          </WebPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 18, borderBottomWidth: 3, marginBottom: -1, cursor: 'pointer' as never },
});
