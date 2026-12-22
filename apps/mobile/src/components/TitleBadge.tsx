import { LinearGradient } from 'expo-linear-gradient';
import { type LucideIcon } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { mix } from '@mera-braj/design-tokens';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Round icon badge for page headers: a soft blush gradient disc, a fine border and a primary-coloured
 * line icon. Decorative (the page title next to it carries the name), so it is hidden from screen readers.
 */
export function TitleBadge({ icon: Icon, size = 46 }: { icon: LucideIcon; size?: number }) {
  const { colors } = useTheme();
  return (
    <LinearGradient
      colors={[mix(colors.primarySoft, '#F6C6C0', 0.45), colors.primarySoft]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2, borderColor: mix(colors.primarySoft, colors.primary, 0.18) },
      ]}
    >
      <Icon size={Math.round(size * 0.5)} color={colors.primary} strokeWidth={2} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
