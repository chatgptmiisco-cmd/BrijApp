// The push message sent to a person when an admin has decided their My Seva organisation request.
// Lock-screen safe: no organisation name, place or amount. Pure (no Deno or network), so Node can test it.
import type { SendRequest } from './push.ts';

export type Decision = 'approved' | 'rejected';
/** A decision is only announced shortly after it was made, so a repeated call days later cannot re-notify. */
export const MAX_DECISION_AGE_MS = 60 * 60 * 1000;

export function decisionOf(status: unknown): Decision | null {
  return status === 'approved' || status === 'rejected' ? status : null;
}

export function canAnnounce(reviewedAtIso: string | null, nowMs: number): boolean {
  if (!reviewedAtIso) return false;
  const at = Date.parse(reviewedAtIso);
  return Number.isFinite(at) && nowMs - at >= 0 && nowMs - at <= MAX_DECISION_AGE_MS;
}

export function reviewMessage(userId: string, decision: Decision): SendRequest {
  return {
    userIds: [userId],
    title: 'Mera Brij',
    body: decision === 'approved' ? 'Good news: your organisation request was approved. Tap to see it.' : 'Your organisation request has been reviewed. Tap to see the result.',
    route: '/seva/requests',
    appEnv: null,
  };
}
