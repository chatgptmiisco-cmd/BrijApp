import { identityRepository } from '@/core/identity/identity-repository';
import { ownerLifecycle } from '@/core/identity/owner-lifecycle';
import { getOpenSession } from '@/features/yatra/yatra-persistence';
import { getDatabase } from '@/core/storage/database';
import { getSupabase } from '@/core/sync/supabase-client';
import { pushService } from '@/core/push/push-runtime';
import { credentialStore } from './secure-credentials';
import { planSignIn, planSignOut } from './owner-switch';
import { type OtpSession } from './otp-api';

/**
 * Signs the person in or out on this phone. Order matters and is fixed:
 *  1. refuse while a journey is being recorded (its location task belongs to the current owner),
 *  2. run every owner teardown (stop audio, sync, caches),
 *  3. store the session in the secure store (only when "Remember me" is on),
 *  4. switch the active owner. Local records are never moved or deleted: a guest's journeys stay
 *     under the guest owner and are NOT merged into the account (that needs an explicit,
 *     confirmed merge screen, which does not exist yet).
 */
export type AccountChange = { ok: true } | { ok: false; reason: 'journey-open' | 'storage' };

const USER_ID = /^[A-Za-z0-9-]{8,64}$/;

/** Tokens kept only for this app run when "Remember me" is off. */
let memorySession: OtpSession | null = null;

async function journeyIsOpen(ownerId: string): Promise<boolean> {
  const { db } = await getDatabase();
  return (await getOpenSession(db, ownerId)) !== null;
}

export const accountSession = {
  async signIn(session: OtpSession, remember: boolean): Promise<AccountChange> {
    if (!USER_ID.test(session.userId)) return { ok: false, reason: 'storage' };
    const current = await identityRepository.ensureActiveOwner();
    if (await journeyIsOpen(current.id)) return { ok: false, reason: 'journey-open' };
    const plan = planSignIn({ current, accountUserId: session.userId, guestHasRecords: false, userConfirmedMerge: false, journal: undefined });
    try {
      if (plan.reason !== 'already-signed-in') {
        await ownerLifecycle.runTeardowns({ fromOwnerId: current.id, toOwnerId: plan.toOwnerId, reason: plan.reason });
      }
      if (remember) {
        await credentialStore.set(session.userId, 'session', JSON.stringify({ refreshToken: session.refreshToken, userId: session.userId }));
        memorySession = null;
      } else {
        await credentialStore.remove(session.userId, 'session');
        memorySession = session;
      }
      await identityRepository.activateOwner(session.userId, 'account');
      return { ok: true };
    } catch {
      return { ok: false, reason: 'storage' };
    }
  },

  async signOut(): Promise<AccountChange> {
    const current = await identityRepository.ensureActiveOwner();
    if (current.kind === 'guest') return { ok: true };
    if (await journeyIsOpen(current.id)) return { ok: false, reason: 'journey-open' };
    try {
      // This phone must stop receiving the account's notifications (needs the session, so before it is cleared).
      await pushService.revokeForSignOut(current.id);
      const guestId = await identityRepository.ensureDeviceGuestOwnerId();
      const plan = planSignOut({ current, deviceGuestOwnerId: guestId });
      if (plan.reason === 'already-guest') return { ok: true };
      await ownerLifecycle.runTeardowns({ fromOwnerId: current.id, toOwnerId: plan.toOwnerId, reason: 'sign-out' });
      await credentialStore.removeAll(current.id);
      memorySession = null;
      void getSupabase()?.auth.signOut({ scope: 'local' }).catch(() => undefined);
      await identityRepository.activateOwner(plan.toOwnerId, 'guest');
      return { ok: true };
    } catch {
      return { ok: false, reason: 'storage' };
    }
  },

  /**
   * App start: an account owner without a stored session (Remember me was off, or the secure store
   * was cleared) goes back to the guest owner so nobody is left "signed in" without a session.
   */
  async reconcileAtStart(): Promise<void> {
    try {
      const current = await identityRepository.ensureActiveOwner();
      if (current.kind !== 'account') return;
      const stored = await credentialStore.get(current.id, 'session');
      if (stored || memorySession) return;
      const guestId = await identityRepository.getDeviceGuestOwnerId();
      if (guestId) await identityRepository.activateOwner(guestId, 'guest');
    } catch {
      /* leave the owner as is; signing out remains available */
    }
  },
};
