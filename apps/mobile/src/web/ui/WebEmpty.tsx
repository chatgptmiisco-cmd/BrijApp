import { type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from './Panel';
import { WebButton } from './WebButton';

/** Empty, error or "not on the web" state: an icon, one honest sentence of explanation and at most one action. */
export function WebEmpty({
  icon: Icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Panel padding={40} style={styles.panel}>
      <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
        <Icon size={28} color={colors.primary} />
      </View>
      <AppText display variant="title" color="heading" align="center" accessibilityRole="header">{title}</AppText>
      {body ? <AppText color="textSecondary" align="center" style={styles.body}>{body}</AppText> : null}
      {actionLabel && onAction ? (
        <View style={styles.action}>
          <WebButton label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { alignItems: 'center', gap: 14 },
  icon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  body: { maxWidth: 460 },
  action: { alignSelf: 'center', alignItems: 'center' },
});
