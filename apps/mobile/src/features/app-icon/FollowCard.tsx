import { Check, Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { Toggle } from '@/components/Toggle';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useTheme } from '@/theme/ThemeProvider';
import { type AppIconId } from './app-icon-catalog';
import { type FollowView } from './follow-controller';

const DATE_LOCALE = { en: 'en-IN', hi: 'hi-IN', hinglish: 'en-IN', gu: 'gu-IN' } as const;

/** "Follow Brij": opt in to festival icons chosen remotely. Off by default; picking an icon by hand turns it off. */
export function FollowCard({
  view,
  onToggle,
  onApplyPending,
  nameOf,
}: {
  view: FollowView;
  onToggle: (on: boolean) => void;
  onApplyPending: () => void;
  nameOf: (id: AppIconId | null) => string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = usePreferencesStore((s) => s.language);

  let status: string | null = null;
  if (view.follow) {
    if (view.busy && view.remoteEnabled === null) status = t('appIcon.followChecking');
    else if (view.unsupportedIcon) status = t('appIcon.followUnsupported');
    else if (view.festival && view.activeUntil) {
      let date: string;
      try {
        // Festival dates are set in Indian Standard Time, so they are shown in it whatever the phone's zone.
        date = new Date(view.activeUntil).toLocaleDateString(DATE_LOCALE[language], {
          day: 'numeric',
          month: 'short',
          timeZone: 'Asia/Kolkata',
        });
      } catch {
        date = new Date(view.activeUntil).toDateString();
      }
      status = t('appIcon.followFestival', { name: view.festival, date });
    } else if (view.remoteEnabled === null) status = t('appIcon.followOffline');
    else if (view.remoteEnabled === false || view.offline)
      status = view.offline ? t('appIcon.followOffline') : t('appIcon.followNone');
    else status = t('appIcon.followActive');
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.row}>
        <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
          <Sparkles size={18} color={colors.primary} strokeWidth={2.2} />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyLarge" weight="semibold" color="heading">
            {t('appIcon.followTitle')}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t('appIcon.followHint')}
          </AppText>
        </View>
        <Toggle
          value={view.follow}
          onValueChange={onToggle}
          accessibilityLabel={t('appIcon.followTitle')}
        />
      </View>
      {status ? (
        <View style={styles.statusRow}>
          {view.festival && !view.unsupportedIcon ? (
            <Check size={14} color={colors.success} strokeWidth={3} />
          ) : null}
          <AppText
            variant="small"
            weight="medium"
            color="primary"
            accessibilityLiveRegion="polite"
            style={styles.status}
          >
            {status}
          </AppText>
        </View>
      ) : null}
      {view.follow && view.pending ? (
        <View style={[styles.pending, { backgroundColor: colors.primarySoft }]}>
          <AppText variant="body" weight="semibold" color="heading">
            {t(view.pending.restore ? 'appIcon.pendingRestore' : 'appIcon.pendingTitle', {
              name: nameOf(view.pending.icon),
            })}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {t('appIcon.pendingNote')}
          </AppText>
          <PrimaryButton
            size="sm"
            label={t('appIcon.pendingApply')}
            onPress={onApplyPending}
            loading={view.busy}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  status: { flex: 1 },
  pending: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
});
