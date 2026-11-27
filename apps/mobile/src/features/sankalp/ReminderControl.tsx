import { Bell } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { GhostButton } from '@/components/Buttons';
import { ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { useToast } from '@/components/Toast';
import { isAvailable } from '@/core/native/optional-modules';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import { parseReminderTime, REMINDER_PRESETS } from './reminders';
import { type GoalDefinition } from './sankalp-logic';

/** A local time like "07:00" written for the interface language ("7:00 AM", "सुबह 7:00"…). */
function displayTime(value: string, intl: string): string {
  const parsed = parseReminderTime(value);
  if (!parsed) return value;
  try {
    return new Intl.DateTimeFormat(intl, { hour: 'numeric', minute: '2-digit' }).format(
      new Date(2000, 0, 1, parsed.hour, parsed.minute),
    );
  } catch {
    return value;
  }
}

/**
 * Opt-in daily reminder for one goal: a row showing the current setting and a sheet to pick a time
 * or turn it off. Permission is requested only when a time is chosen. If this build has no
 * notifications module the row says so honestly instead of pretending to work.
 */
export function ReminderControl({ goal }: { goal: GoalDefinition }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { colors, language } = useTheme();
  const setReminder = useSankalpStore((s) => s.setReminder);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<null | 'denied' | 'unavailable'>(null);
  const intl = intlLocaleFor(language);
  const supported = isAvailable('notifications');
  const current = goal.reminderTime;

  const choose = async (time: string | null) => {
    setNote(null);
    const result = await setReminder(goal.id, time);
    if (result === 'ok') setOpen(false);
    else if (result === 'denied' || result === 'unavailable') setNote(result);
    else toast.show(t('sankalp.errStorage'), 'error');
  };

  if (!supported) {
    return <ListRow icon={Bell} title={t('ui.reminderTitle')} subtitle={t('ui.reminderUnavailable')} />;
  }

  return (
    <>
      <ListRow
        icon={Bell}
        title={t('ui.reminderTitle')}
        value={current ? t('ui.reminderDaily', { time: displayTime(current, intl) }) : t('ui.reminderOff')}
        onPress={() => {
          setNote(null);
          setOpen(true);
        }}
      />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={t('ui.reminderTitle')}>
        <AppText variant="small" color="textSecondary">
          {t('ui.reminderHint')}
        </AppText>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {REMINDER_PRESETS.map((time) => {
            const selected = current === time;
            return (
              <PressableScale
                key={time}
                onPress={() => void choose(time)}
                feedback
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={displayTime(time, intl)}
                style={[styles.chip, { backgroundColor: selected ? colors.primary : colors.primarySoft }]}
              >
                <AppText variant="small" weight="semibold" color={selected ? 'onPrimary' : 'primary'}>
                  {displayTime(time, intl)}
                </AppText>
              </PressableScale>
            );
          })}
        </View>
        {note === 'denied' ? (
          <View style={styles.note}>
            <AppText variant="small" color="warning" accessibilityLiveRegion="polite">
              {t('ui.reminderDenied')}
            </AppText>
            <GhostButton label={t('yatra.permOpenSettings')} onPress={() => void Linking.openSettings()} />
          </View>
        ) : null}
        {note === 'unavailable' ? (
          <AppText variant="small" color="warning" accessibilityLiveRegion="polite">
            {t('ui.reminderUnavailable')}
          </AppText>
        ) : null}
        {current ? <GhostButton label={t('ui.reminderTurnOff')} onPress={() => void choose(null)} /> : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 44,
    minWidth: 76,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { gap: spacing.xs },
});
