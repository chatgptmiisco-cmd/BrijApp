import { useCanGoBack, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';

interface AppHeaderProps {
  title: string;
  /** Show a back button when there is somewhere to go back to. */
  back?: boolean;
  trailing?: ReactNode;
}

/** Stack-screen header: a small round back button and a 24-unit title. */
export function AppHeader({ title, back = false, trailing }: AppHeaderProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const canGoBack = useCanGoBack();
  const canShowBack = back && canGoBack;

  return (
    <View style={styles.row}>
      {canShowBack ? (
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
        />
      ) : null}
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
}: {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.large}>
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
  largeText: { flex: 1, gap: spacing.xxs },
});
