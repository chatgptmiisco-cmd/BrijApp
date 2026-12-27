import { Children, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Equal-width responsive grid. `columns` is the number of columns at the current width; each cell is
 * measured in pixels from the container, so cards keep a stable width and never stretch. A cell can
 * span several columns by wrapping its child in `<Span n>`.
 */
export function Grid({ columns, gap = 24, children }: { columns: number; gap?: number; children: ReactNode }) {
  const [width, setWidth] = useState(0);
  const cell = width > 0 ? Math.floor((width - gap * (columns - 1)) / columns) : 0;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.grid, { gap }]}>
      {width > 0
        ? Children.toArray(children).map((child, i) => {
            const span = typeof child === 'object' && child && 'props' in child ? ((child.props as { span?: number }).span ?? 1) : 1;
            const n = Math.min(span, columns);
            return (
              <View key={i} style={{ width: cell * n + gap * (n - 1) }}>
                {child}
              </View>
            );
          })
        : null}
    </View>
  );
}

/** Marks a grid child as spanning `span` columns. */
export function Span({ children }: { span: number; children: ReactNode }) {
  return <>{children}</>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
});
