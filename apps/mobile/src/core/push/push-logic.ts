/**
 * Push notifications: the rules that do not depend on the phone. A tapped notification may carry an in-app `route`;
 * only a plain app path is ever followed (never a web address), so a message can open a screen but nothing else.
 */
const ROUTE = /^\/[a-z0-9\-/]{0,120}$/;

export function isSafeRoute(route: unknown): route is string {
  return typeof route === 'string' && ROUTE.test(route) && !route.includes('//') && !route.includes('..');
}

/** The in-app path a notification asks to open, or null. Reads `data.route` from the notification content. */
export function routeFromNotificationData(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const route = (data as { route?: unknown }).route;
  return isSafeRoute(route) ? route : null;
}

export type PushState = 'on' | 'off' | 'denied' | 'unavailable' | 'signed-out';
export type PushEnableResult = 'ok' | 'denied' | 'unavailable' | 'signed-out' | 'network';
