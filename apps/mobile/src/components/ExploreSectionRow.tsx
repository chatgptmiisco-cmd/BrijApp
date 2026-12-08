import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { mix, radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { SolidPin } from '@/components/SolidPin';
import { useTheme } from '@/theme/ThemeProvider';

/** A section title for Explore: icon (or the solid pin), title and a "View all" pill. */
export function SectionRow({ icon, title, onViewAll, viewAll }: { icon: 'pin' | LucideIcon; title: string; onViewAll: () => void; viewAll: string }) {
  const { colors } = useTheme();
  const Icon = icon === 'pin' ? null : icon;
  return (
    <View style={styles.sectionHead}>
      {Icon ? <Icon size={24} color={colors.primary} strokeWidth={2} /> : <SolidPin size={24} hole={colors.background} />}
      <AppText variant="subtitle" roboto weight="medium" accessibilityRole="header" style={styles.grow}>
        {title}
      </AppText>
      <PressableScale
        onPress={onViewAll}
        accessibilityRole="button"
        accessibilityLabel={viewAll}
        style={[styles.viewAll, { backgroundColor: mix(colors.primarySoft, colors.primary, 0.08) }]}
      >
        <AppText variant="small" roboto weight="medium" color="primary">
          {viewAll}
        </AppText>
        <ArrowRight size={16} color={colors.primary} strokeWidth={2} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, minHeight: 34, paddingHorizontal: spacing.md + 2, borderRadius: radius.pill },
});
