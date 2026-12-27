import { type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from './Panel';
import { track } from './tracking';

/** One figure with a caption (and an optional icon): the building block of stat strips. */
export function WebStat({ label, value, hint, icon: Icon }: { label: string; value: string; hint?: string; icon?: LucideIcon }) {
  const { colors } = useTheme();
  return (
    <Panel padding={20} style={styles.panel}>
      <View style={styles.head}>
        {Icon ? (
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
            <Icon size={18} color={colors.primary} />
          </View>
        ) : null}
        <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(1.4) }}>{label.toUpperCase()}</AppText>
      </View>
      <AppText display variant="headline" color="heading" style={styles.value}>{value}</AppText>
      {hint ? <AppText variant="small" color="textSecondary">{hint}</AppText> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 6, flexGrow: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  value: { fontSize: 34, lineHeight: 42 },
});
