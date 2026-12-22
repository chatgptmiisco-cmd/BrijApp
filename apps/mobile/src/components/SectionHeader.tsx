import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
}

export function SectionHeader({ title, subtitle, trailing }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText variant="subtitle" display color="heading" accessibilityRole="header">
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
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, marginBottom: spacing.md },
  text: { flex: 1, gap: 2 },
});
