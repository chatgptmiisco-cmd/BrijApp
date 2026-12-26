import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { ensureNotificationHandler } from '@/features/sankalp/reminders-service';
import { logNotification } from '@/features/notifications/notifications-sql';
import { optionalModules } from '@/core/native/optional-modules';
import { useIdentityStore } from '@/stores/identity-store';
import { routeFromNotificationData } from './push-logic';
import { pushService } from './push-runtime';

const log = createLogger('push-bridge');
let lastOpened: string | null = null;
let lastLogged: string | null = null;

/**
 * Mounted once inside the app (after the router exists). It shows notifications while the app is open, opens the screen a
 * tapped notification asks for (in-app paths only, also when the tap started the app), keeps a turned-on phone registered,
 * and re-registers when the push token changes. It renders nothing.
 */
export function PushBridge() {
  const router = useRouter();
  const { t } = useTranslation();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const kind = useIdentityStore((s) => s.kind);

  useEffect(() => {
    const N = optionalModules.notifications();
    if (!N) return undefined;
    ensureNotificationHandler();

    type Content = { title?: string | null; body?: string | null; data?: unknown };
    const record = (id: string, content: Content) => {
      if (!ownerId || lastLogged === id) return;
      lastLogged = id;
      const title = content.title?.trim() || t('notifications.title');
      void getDatabase()
        .then(({ db }) =>
          logNotification(db, ownerId, { id, title, body: content.body?.trim() ?? '', route: routeFromNotificationData(content.data) }, new Date().toISOString()),
        )
        .catch((error: unknown) => log.warn('could not log notification', error));
    };

    const open = (response: { notification: { request: { identifier: string; content: Content } } }) => {
      const id = response.notification.request.identifier;
      record(id, response.notification.request.content);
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
    const received = N.addNotificationReceivedListener((notification: { request: { identifier: string; content: Content } }) =>
      record(notification.request.identifier, notification.request.content),
    );
    return () => {
      tap.remove();
      received.remove();
    };
  }, [router, ownerId, t]);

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
