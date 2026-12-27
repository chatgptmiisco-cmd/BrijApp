import { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/** Raised content surface: rounded card with a hairline border and a soft shadow. */
export function Panel({ children, style, padding = 24 }: { children: ReactNode; style?: StyleProp<ViewStyle>; padding?: number }) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.card, borderColor: colors.separator, padding },
        { boxShadow: isDark ? '0 10px 30px rgba(0,0,0,0.35)' : '0 10px 30px rgba(60,20,20,0.07)' } as never,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth },
});
