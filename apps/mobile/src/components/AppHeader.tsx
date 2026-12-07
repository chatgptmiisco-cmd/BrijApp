import { type LucideIcon } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { TitleBadge } from '@/components/TitleBadge';

interface AppHeaderProps {
  title: string;
  trailing?: ReactNode;
  /** Optional round icon badge between the back button and the title. */
  icon?: LucideIcon;
}

/** Stack-screen header: a small round back button and a 24-unit title. */
export function AppHeader({ title, trailing, icon }: AppHeaderProps) {
  return (
    <View style={styles.row}>
      {icon ? <TitleBadge icon={icon} /> : null}
      <AppText variant="title" display accessibilityRole="header" style={styles.title} numberOfLines={2}>
        {title}
      </AppText>
      {trailing}
    </View>
  );
}

/**
 * Tab-screen header: a 28-unit large title with an optional one-line subtitle and trailing action.
 * Tabs have no back button, so the title leads the page.
 */
export function LargeTitle({
  title,
  subtitle,
  trailing,
  icon,
}: {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  /** Optional round icon badge before the title. */
  icon?: LucideIcon;
}) {
  return (
    <View style={[styles.large, icon ? styles.largeIcon : null]}>
      {icon ? <TitleBadge icon={icon} /> : null}
      <View style={styles.largeText}>
        <AppText variant="headline" display accessibilityRole="header" numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  title: { flex: 1 },
  large: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  largeIcon: { alignItems: 'center' },
  largeText: { flex: 1, gap: spacing.xxs },
});
