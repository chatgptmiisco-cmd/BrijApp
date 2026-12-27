import * as Location from 'expo-location';
import { i18n } from '@/i18n';
import { type LocationPolicy } from './lease-registry';

/**
 * The platform half of the location coordinator: start/stop the ONE location source. On Android and iOS it is the
 * expo-location background task (foreground service on Android). The browser version is `location-driver.web.ts`.
 * Moved out of location-coordinator.ts unchanged so the coordinator's rules are shared by both platforms.
 */
export const LOCATION_TASK = 'mera-braj-location-task';

export const locationDriver = {
  /** Whether the source is currently running. */
  hasStarted(): Promise<boolean> {
    return Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
  },

  async start(policy: LocationPolicy): Promise<void> {
    const accuracy = policy.accuracy === 'high' ? Location.Accuracy.High : Location.Accuracy.Balanced;
    // The always-on "presence" purpose alone needs far less than a recorded journey: a position every
    // minute or 50 m is enough for daily distance and the current town, and spares the battery.
    const presenceOnly = policy.purposes.length === 1 && policy.purposes[0] === 'presence';
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy,
      // Hypotheses from spec §7.5; tune on field walks.
      timeInterval: presenceOnly ? 60000 : 5000,
      distanceInterval: presenceOnly ? 50 : 5,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      activityType: presenceOnly ? Location.ActivityType.Other : Location.ActivityType.Fitness,
      foregroundService: {
        // Neutral wording on purpose: this notification can appear on the lock screen (spec §10.2).
        notificationTitle: i18n.t('common.appName'),
        notificationBody: i18n.t(presenceOnly ? 'presence.notificationBody' : 'yatra.notificationBody'),
        killServiceOnDestroy: false,
      },
    });
  },

  stop(): Promise<void> {
    return Location.stopLocationUpdatesAsync(LOCATION_TASK);
  },
};
