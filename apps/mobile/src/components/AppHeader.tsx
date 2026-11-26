import { useRouter } from 'expo-router';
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

export function AppHeader({ title, back = false, trailing }: AppHeaderProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const canShowBack = back && router.canGoBack();

  return (
    <View style={styles.row}>
      {canShowBack ? (
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
        />
      ) : null}
      <AppText variant="title" accessibilityRole="header" style={styles.title} numberOfLines={2}>
        {title}
      </AppText>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  title: { flex: 1 },
});
