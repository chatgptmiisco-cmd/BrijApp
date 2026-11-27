import { StyleSheet, View } from 'react-native';
import { type LucideIcon } from 'lucide-react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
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
    <BottomSheet visible={visible} onClose={onSecondary ?? (() => undefined)} title={title}>
      <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
        <Icon size={28} color={colors.primary} strokeWidth={1.8} />
      </View>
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
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
