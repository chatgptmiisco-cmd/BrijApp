import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { useTheme } from '@/theme/ThemeProvider';

interface ConfirmationDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirm/cancel dialog for destructive or irreversible actions (discard journey,
 * delete account...). Android back and tapping the scrim both cancel; nothing happens on dismiss.
 */
export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const { colors } = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <Pressable
        style={[styles.scrim, { backgroundColor: colors.overlay }]}
        onPress={onCancel}
        accessibilityLabel={cancelLabel}
        accessibilityRole="button"
      >
        <Pressable
          accessible={false}
          onPress={() => undefined}
          style={[styles.dialog, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View accessibilityViewIsModal style={styles.body}>
            <AppText variant="subtitle" accessibilityRole="header">
              {title}
            </AppText>
            <AppText color="textSecondary">{message}</AppText>
            <View style={styles.actions}>
              <PrimaryButton label={confirmLabel} onPress={onConfirm} />
              <SecondaryButton label={cancelLabel} onPress={onCancel} />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'center', padding: spacing.xl },
  dialog: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.xl },
  body: { gap: spacing.md },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
