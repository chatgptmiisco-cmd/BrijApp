import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { WebPressable } from './WebPressable';

export interface WebChoiceItem<K extends string> {
  readonly key: K;
  readonly label: string;
}

/**
 * Pill choices in a radio group (single choice) with arrow-key movement and a visible focus ring. `toggle` renders one
 * on/off pill (`role="switch"` semantics through `aria-checked`) for a yes/no option.
 */
export function WebChoice<K extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly WebChoiceItem<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.wrap}>
      {items.map((item, i) => {
        const on = item.key === value;
        return (
          <WebPressable
            key={item.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, selected: on }}
            accessibilityLabel={item.label}
            onPress={() => onChange(item.key)}
            onKeyDown={((e: { key: string }) => {
              const next = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? items[i + 1] : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? items[i - 1] : undefined;
              if (next) onChange(next.key);
            }) as never}
            style={({ hovered, focused }) => [
              styles.pill,
              { backgroundColor: on ? colors.primary : hovered ? colors.accentSoft : colors.primarySoft, borderColor: on ? colors.primary : colors.separator },
              { transitionProperty: 'background-color', transitionDuration: '140ms' } as never,
              focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
            ]}
          >
            <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.text }}>
              {item.label}
            </AppText>
          </WebPressable>
        );
      })}
    </View>
  );
}

export function WebToggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={() => onChange(!on)}
      style={({ hovered, focused }) => [
        styles.pill,
        { backgroundColor: on ? colors.primary : hovered ? colors.accentSoft : colors.primarySoft, borderColor: on ? colors.primary : colors.separator },
        focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
      ]}
    >
      <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.text }}>
        {label}
      </AppText>
    </WebPressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pill: { minHeight: 44, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1, justifyContent: 'center', cursor: 'pointer' as never },
});
