import { TriangleAlert } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { type LucideIcon } from 'lucide-react-native';
import { mix, radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { type ArtName } from '@/components/art/svg';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { useTheme } from '@/theme/ThemeProvider';

interface EmptyStateProps {
  /** Icon badge, or contextual illustration via `art` (which replaces the badge). */
  icon?: LucideIcon;
  art?: ArtName;
  title: string;
  body: string;
  /** Optional call to action. Never a button that does nothing. */
  action?: { label: string; onPress: () => void; primary?: boolean };
  children?: ReactNode;
}

/** Honest empty / unavailable state: explains what is missing and what the user can do. */
export function EmptyState({ icon: Icon, art, title, body, action, children }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="summary">
      {art ? (
        <View style={styles.art}>
          <Art name={art} width={150} />
        </View>
      ) : Icon ? (
        <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
          <Icon size={36} color={colors.primary} strokeWidth={1.75} />
        </View>
      ) : null}
      <AppText variant="subtitle" align="center" accessibilityRole="header">
        {title}
      </AppText>
      <AppText color="textSecondary" align="center">
        {body}
      </AppText>
      {children}
      {action ? (
        action.primary ? (
          <PrimaryButton label={action.label} onPress={action.onPress} />
        ) : (
          <SecondaryButton label={action.label} onPress={action.onPress} />
        )
      ) : null}
    </View>
  );
}

interface ErrorStateProps {
  title?: string;
  body?: string;
  onRetry?: () => void;
}

/** Recoverable error: plain language, a next action, never a stack trace. */
export function ErrorState({ title, body, onRetry }: ErrorStateProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <View style={[styles.badge, { backgroundColor: mix(colors.card, colors.error, 0.12) }]}>
        <TriangleAlert size={36} color={colors.error} strokeWidth={1.75} />
      </View>
      <AppText variant="subtitle" align="center" accessibilityRole="header">
        {title ?? t('states.errorTitle')}
      </AppText>
      <AppText color="textSecondary" align="center">
        {body ?? t('states.errorBody')}
      </AppText>
      {onRetry ? <PrimaryButton label={t('common.retry')} onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'stretch',
    gap: spacing.md,
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.lg,
  },
  art: { alignItems: 'center' },
  badge: {
    alignSelf: 'center',
    width: 88,
    height: 88,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
