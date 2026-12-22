import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ensureNotificationHandler } from '@/features/sankalp/reminders-service';
import { optionalModules } from '@/core/native/optional-modules';
import { useIdentityStore } from '@/stores/identity-store';
import { routeFromNotificationData } from './push-logic';
import { pushService } from './push-runtime';

let lastOpened: string | null = null;

/**
 * Mounted once inside the app (after the router exists). It shows notifications while the app is open, opens the screen a
 * tapped notification asks for (in-app paths only, also when the tap started the app), keeps a turned-on phone registered,
 * and re-registers when the push token changes. It renders nothing.
 */
export function PushBridge() {
  const router = useRouter();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const kind = useIdentityStore((s) => s.kind);

  useEffect(() => {
    const N = optionalModules.notifications();
    if (!N) return undefined;
    ensureNotificationHandler();
    const open = (response: { notification: { request: { identifier: string; content: { data?: unknown } } } }) => {
      const id = response.notification.request.identifier;
      if (lastOpened === id) return; // the same tap is delivered by both the launch check and the listener
      lastOpened = id;
      const route = routeFromNotificationData(response.notification.request.content.data);
      if (!route) return;
      try {
        router.push(route as never);
      } catch {
        /* the app was not ready to navigate; the tap is simply not followed */
      }
    };
    void N.getLastNotificationResponseAsync().then((r) => { if (r) open(r); }).catch(() => undefined);
    const tap = N.addNotificationResponseReceivedListener(open);
    return () => tap.remove();
  }, [router]);

  useEffect(() => {
    if (kind !== 'account' || !ownerId) return undefined;
    const N = optionalModules.notifications();
    void pushService.refresh(ownerId);
    // Just logged in or signed up: ask for notification permission once (a short pause lets the next screen settle first).
    const offer = setTimeout(() => void pushService.offerOnce(ownerId, true), 1500);
    const rotated = N?.addPushTokenListener(() => void pushService.refresh(ownerId));
    return () => {
      clearTimeout(offer);
      rotated?.remove();
    };
  }, [kind, ownerId]);

  return null;
}
