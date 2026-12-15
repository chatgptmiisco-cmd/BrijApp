import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';

interface PageHeaderProps {
  title: string;
  /** Beside the title, smaller: a count, or the name in another script. */
  subtitle?: string;
  /** Small line above the title: where this page sits ("Home", "Bhakti Sangrah · Mantra"). */
  path?: string;
  /** Tiny round picture before the title. */
  art?: string | null;
  /** Something at the far right (a favourite button, for example). */
  trailing?: ReactNode;
  /** For pages whose background is dark (Now Playing). */
  onDark?: boolean;
}

/**
 * The header of every stack page (the approved "F" design): a round back button, a small path line, and under it a tiny round picture,
 * the title and a sub-title. About 60 units tall, so the page content starts sooner than with the old large header.
 */
export function PageHeader({ title, subtitle, path, art, trailing, onDark = false }: PageHeaderProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const ink = onDark ? '#FFFFFF' : colors.text;
  const soft = onDark ? '#CDBFB4' : colors.textSecondary;
  return (
    <View style={styles.row}>
      <PressableScale
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        hitSlop={4}
        style={[styles.back, { backgroundColor: onDark ? 'rgba(255,255,255,0.16)' : colors.primarySoft }]}
      >
        <ChevronLeft size={22} color={ink} strokeWidth={2} />
      </PressableScale>
      <View style={styles.text}>
        {path ? <AppText variant="caption" numberOfLines={1} style={{ color: soft }}>{path}</AppText> : null}
        <View style={styles.titleRow}>
          {art ? <Image source={{ uri: art }} style={styles.art} accessibilityIgnoresInvertColors /> : null}
          <AppText display weight="bold" numberOfLines={1} accessibilityRole="header" style={[styles.title, { color: ink }]}>{title}</AppText>
          {subtitle ? <AppText variant="small" numberOfLines={1} style={[styles.sub, { color: soft }]}>{subtitle}</AppText> : null}
        </View>
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52 },
  back: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  art: { width: 24, height: 24, borderRadius: radius.pill },
  title: { fontSize: 20, lineHeight: 26, flexShrink: 1 },
  sub: { flexShrink: 2 },
});
