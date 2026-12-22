import { type LucideIcon } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PageHeader } from '@/components/PageHeader';
import { TitleBadge } from '@/components/TitleBadge';

interface AppHeaderProps {
  title: string;
  trailing?: ReactNode;
  /** Kept so existing screens compile; the header no longer shows a badge. */
  icon?: LucideIcon;
  /** Small line above the title: where this page sits. */
  path?: string;
  subtitle?: string;
}

/**
 * Stack-screen header: the same approved header as every other page (round back button, optional path line, serif title).
 * Every screen that can go back uses it, so the back button looks and sits the same everywhere.
 */
export function AppHeader({ title, trailing, path, subtitle }: AppHeaderProps) {
  return (
    <View style={styles.wrap}>
      <PageHeader title={title} path={path} subtitle={subtitle} trailing={trailing} />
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
  wrap: { paddingBottom: spacing.sm },
  large: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  largeIcon: { alignItems: 'center' },
  largeText: { flex: 1, gap: spacing.xxs },
});
