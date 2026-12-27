import * as Location from 'expo-location';
import { type LocationPolicy } from './lease-registry';

/**
 * Browser location source. A web page cannot run location in the background: positions arrive only while the tab is open
 * (a locked screen or a closed tab pauses them). So Parikrama recording and the presence signal work while Mera Brij is open
 * in front of the person, using the browser's own permission prompt, and stop when the tab goes away. Each position goes through
 * the same pipeline as the phone's background task (`processLocationBatch`).
 */
export const LOCATION_TASK = 'mera-braj-location-task';

let subscription: Location.LocationSubscription | null = null;
let starting: Promise<void> | null = null;

export const locationDriver = {
  async hasStarted(): Promise<boolean> {
    return subscription !== null;
  },

  async start(policy: LocationPolicy): Promise<void> {
    if (starting) await starting;
    if (subscription) return;
    const presenceOnly = policy.purposes.length === 1 && policy.purposes[0] === 'presence';
    starting = (async () => {
      const { processLocationBatch } = await import('./location-task');
      subscription = await Location.watchPositionAsync(
        {
          accuracy: policy.accuracy === 'high' ? Location.Accuracy.High : Location.Accuracy.Balanced,
          timeInterval: presenceOnly ? 60000 : 5000,
          distanceInterval: presenceOnly ? 50 : 5,
        },
        (location) => {
          void processLocationBatch([location]);
        },
      );
    })();
    try {
      await starting;
    } finally {
      starting = null;
    }
  },

  async stop(): Promise<void> {
    const current = subscription;
    subscription = null;
    current?.remove();
  },
};
