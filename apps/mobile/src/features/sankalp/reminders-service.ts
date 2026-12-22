import { Platform } from 'react-native';
import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { planReminderSync, type ReminderGoal } from './reminders';

const log = createLogger('reminders');
const CHANNEL = 'sankalp-reminders';

/** `unavailable`: this build has no notifications module (needs an app update). `denied`: OS permission off. */
export type ReminderAvailability = 'ok' | 'denied' | 'unavailable';

let handlerSet = false;

/** Show notifications while the app is open (reminders and push). Safe to call many times. */
export function ensureNotificationHandler(): void {
  const N = optionalModules.notifications();
  if (!N || handlerSet) return;
  try {
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    handlerSet = true;
  } catch (error) {
    log.warn('could not set the notification handler', error);
  }
}

/** Whether reminders can be shown. With `request`, asks the OS for permission (only when the person enables one). */
export async function reminderPermission(request: boolean): Promise<ReminderAvailability> {
  const N = optionalModules.notifications();
  if (!N) return 'unavailable';
  try {
    ensureNotificationHandler();
    let status = await N.getPermissionsAsync();
    if (!status.granted && request && status.canAskAgain !== false) {
      status = await N.requestPermissionsAsync();
    }
    return status.granted ? 'ok' : 'denied';
  } catch (error) {
    log.warn('could not read notification permission', error);
    return 'unavailable';
  }
}

/**
 * Makes the phone's scheduled reminders match the goals (see planReminderSync): cancels ours, schedules
 * the wanted ones as repeating daily notifications. The text is generic by design: it never shows the
 * goal's name, so nothing private appears on the lock screen. Never throws.
 */
export async function syncReminders(
  goals: readonly ReminderGoal[],
  text: { title: string; body: string },
): Promise<ReminderAvailability> {
  const N = optionalModules.notifications();
  if (!N) return 'unavailable';
  try {
    const existing = await N.getAllScheduledNotificationsAsync();
    const plan = planReminderSync(
      goals,
      existing.map((n) => n.identifier),
    );
    await Promise.all(plan.cancel.map((id) => N.cancelScheduledNotificationAsync(id)));
    if (plan.schedule.length === 0) return 'ok';

    const permission = await reminderPermission(false);
    if (permission !== 'ok') return permission;

    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CHANNEL, {
        name: 'Sankalp reminders',
        importance: N.AndroidImportance.DEFAULT,
        lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE,
      });
    }
    for (const item of plan.schedule) {
      await N.scheduleNotificationAsync({
        identifier: item.id,
        content: { title: text.title, body: text.body, data: { route: '/sankalp' } },
        trigger: {
          type: N.SchedulableTriggerInputTypes.DAILY,
          hour: item.hour,
          minute: item.minute,
          channelId: CHANNEL,
        },
      });
    }
    return 'ok';
  } catch (error) {
    log.warn('could not update reminders', error);
    return 'unavailable';
  }
}
