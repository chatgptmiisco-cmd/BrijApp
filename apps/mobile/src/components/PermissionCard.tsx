import { Modal, StyleSheet, View } from 'react-native';
import { type LucideIcon } from 'lucide-react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { useTheme } from '@/theme/ThemeProvider';

interface PermissionCardProps {
  visible: boolean;
  icon: LucideIcon;
  title: string;
  body: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Extra honest note, e.g. what happens if the user declines. */
  note?: string;
}

/**
 * Contextual permission explanation shown BEFORE the OS prompt. Always offers a way to decline and
 * continue with a reduced or manual option — a denied permission never dead-ends the user.
 */
export function PermissionCard({
  visible,
  icon: Icon,
  title,
  body,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  note,
}: PermissionCardProps) {
  const { colors } = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onSecondary}
      statusBarTranslucent
    >
      <View style={[styles.scrim, { backgroundColor: colors.overlay }]}>
        <View
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[styles.badge, { backgroundColor: colors.surface }]}>
            <Icon size={30} color={colors.primary} strokeWidth={1.8} />
          </View>
          <AppText variant="subtitle" accessibilityRole="header">
            {title}
          </AppText>
          <AppText color="textSecondary">{body}</AppText>
          {note ? (
            <AppText variant="small" color="textSecondary">
              {note}
            </AppText>
          ) : null}
          <View style={styles.actions}>
            <PrimaryButton label={primaryLabel} onPress={onPrimary} />
            {secondaryLabel && onSecondary ? (
              <SecondaryButton label={secondaryLabel} onPress={onSecondary} />
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'center', padding: spacing.xl },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.xl, gap: spacing.md },
  badge: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
