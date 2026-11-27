import { StyleSheet, View } from 'react-native';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { DestructiveButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';

interface ConfirmationDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Styles the confirm action as destructive (delete, discard). */
  destructive?: boolean;
}

/**
 * Compact bottom-sheet confirm/cancel for destructive or irreversible actions (discard journey,
 * delete account...). Android back, tapping the scrim and dragging down all cancel; nothing happens
 * on dismiss.
 */
export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  destructive,
}: ConfirmationDialogProps) {
  return (
    <BottomSheet visible={visible} onClose={onCancel} title={title}>
      <AppText color="textSecondary">{message}</AppText>
      <View style={styles.actions}>
        {destructive ? (
          <DestructiveButton label={confirmLabel} onPress={onConfirm} />
        ) : (
          <PrimaryButton label={confirmLabel} onPress={onConfirm} />
        )}
        <SecondaryButton label={cancelLabel} onPress={onCancel} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
