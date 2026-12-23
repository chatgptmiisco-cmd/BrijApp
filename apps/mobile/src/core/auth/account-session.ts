import { identityRepository } from '@/core/identity/identity-repository';
import { ownerLifecycle } from '@/core/identity/owner-lifecycle';
import { createLogger } from '@/core/telemetry/logger';
import { getOpenSession } from '@/features/yatra/yatra-persistence';
import { yatraRecorder } from '@/features/yatra/yatra-recorder';
import { getDatabase } from '@/core/storage/database';
import { cloudClientFor } from '@/core/sync/cloud-sync';
import { getSupabase } from '@/core/sync/supabase-client';
import { pushService } from '@/core/push/push-runtime';
import { credentialStore } from './secure-credentials';
import { planSignIn, planSignOut } from './owner-switch';
import { type OtpSession } from './otp-api';

/**
 * Signs the person in or out on this phone. Order matters and is fixed:
 *  1. signing OUT (or deleting the account) never waits on or refuses for an open journey: an
 *     owner decision (2026-12-23) that logout must always complete. A journey still RECORDING is
 *     stopped and marked INTERRUPTED first (yatraRecorder.markInterrupted — the same honest
 *     "recording was cut off" label already used when the OS revokes location mid-journey), so
 *     whatever was recorded is kept, not silently discarded, and the location task is stopped
 *     before the owner changes. Signing IN still refuses while a journey is open (`journeyIsOpen`,
 *     below): that is a different owner's recording, and switching accounts away from it needs an
 *     explicit, confirmed decision, not an automatic interrupt.
 *  2. run every owner teardown (stop audio, sync, caches),
 *  3. store the session in the secure store (only when "Remember me" is on),
 *  4. switch the active owner. Local records are never moved or deleted: a guest's journeys stay
 *     under the guest owner and are NOT merged into the account (that needs an explicit,
 *     confirmed merge screen, which does not exist yet).
 */
export type AccountChange = { ok: true } | { ok: false; reason: 'journey-open' | 'storage' | 'network' | 'unavailable' };

const log = createLogger('account-session');
const USER_ID = /^[A-Za-z0-9-]{8,64}$/;

/** Tokens kept only for this app run when "Remember me" is off. */
let memorySession: OtpSession | null = null;

async function journeyIsOpen(ownerId: string): Promise<boolean> {
  const { db } = await getDatabase();
  return (await getOpenSession(db, ownerId)) !== null;
}

/**
 * Logout/account-deletion must never be blocked by an open journey. If one is recording, stop and
 * mark it INTERRUPTED (keeping every point collected so far) before the owner changes; best effort
 * only — a failure here is logged, never thrown, and the location teardown that runs right after
 * this (in `ownerLifecycle`) stops the task regardless, so sign-out always completes either way. A
 * dangling RECORDING row left behind by a failure here is still recovered honestly, labelled
 * interrupted, the next time the app starts (`yatraRecorder.recover`).
 */
async function interruptOpenJourneyForSignOut(ownerId: string): Promise<void> {
  try {
    const { db } = await getDatabase();
    const session = await getOpenSession(db, ownerId);
    if (session) await yatraRecorder.markInterrupted(session);
  } catch (error) {
    log.warn('could not cleanly interrupt the open journey during sign-out', error);
  }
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
    await interruptOpenJourneyForSignOut(current.id);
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
   * Permanently deletes the signed-in person's own cloud account (self-service only; nobody else's
   * account can be named here). Never blocked by an open journey, exactly like sign-out (same
   * interrupt-and-keep-what-was-recorded handling). The server (`delete-account` edge function)
   * removes the account and, by cascade, every row that references it; this then clears what the
   * phone itself holds for that owner and returns to a fresh guest, the same teardown sign-out uses.
   * The caller is responsible for also clearing local app data (SQLite rows and files), which stays
   * outside this module's scope (see SettingsScreens.tsx's Delete Account flow, which does this).
   */
  async deleteAccount(): Promise<AccountChange> {
    const current = await identityRepository.ensureActiveOwner();
    if (current.kind !== 'account') return { ok: false, reason: 'storage' };
    await interruptOpenJourneyForSignOut(current.id);
    const client = await cloudClientFor(current.id);
    if (!client) return { ok: false, reason: 'unavailable' };
    try {
      const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
      if (error) return { ok: false, reason: 'network' };
    } catch {
      return { ok: false, reason: 'network' };
    }
    try {
      await pushService.revokeForSignOut(current.id);
      const guestId = await identityRepository.ensureDeviceGuestOwnerId();
      await ownerLifecycle.runTeardowns({ fromOwnerId: current.id, toOwnerId: guestId, reason: 'sign-out' });
      await credentialStore.removeAll(current.id);
      memorySession = null;
      void getSupabase()?.auth.signOut({ scope: 'local' }).catch(() => undefined);
      await identityRepository.activateOwner(guestId, 'guest');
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
