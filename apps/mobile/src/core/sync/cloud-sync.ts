import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import { create } from 'zustand';
import { credentialStore } from '@/core/auth/secure-credentials';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { drain, outboxCounts } from './outbox';
import { queueOwnerData } from './queue-owner-data';
import { getSupabase } from './supabase-client';
import { createCloudTransport, type CloudClient } from './supabase-transport';

const log = createLogger('cloud-sync');

/**
 * Saves the signed-in person's data to their own Supabase account.
 *
 * What it needs: an account owner (no guest mode) and a live Supabase session for THAT user (restored
 * from the refresh token kept in the secure store). There is no separate consent step (owner decision
 * 2026-12-08); without a session nothing is sent and the status says so.
 *  - Everything goes through the durable outbox, so a failed or interrupted send is retried safely;
 *    the server accepts replays idempotently and its row-level security allows only the person's own rows.
 */
export type SyncState = 'idle' | 'syncing' | 'off' | 'signed-out' | 'error';

interface SyncStatus {
  readonly state: SyncState;
  readonly pending: number;
  readonly needsAttention: number;
  readonly lastSyncedAt: string | null;
  set(patch: Partial<Omit<SyncStatus, 'set'>>): void;
}

export const useSyncStatus = create<SyncStatus>()((set) => ({
  state: 'idle',
  pending: 0,
  needsAttention: 0,
  lastSyncedAt: null,
  set: (patch) => set(patch),
}));

/** The refresh token is rotated by the server on every refresh: keep the newest one. */
export function watchCloudTokens(): () => void {
  const client = getSupabase();
  if (!client) return () => undefined;
  const { data } = client.auth.onAuthStateChange((event, session) => {
    if ((event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') && session?.refresh_token && session.user.id) {
      void credentialStore
        .get(session.user.id, 'session')
        .then((stored) => {
          // only update an existing "Remember me" session; never start storing one the person declined
          if (stored) {
            return credentialStore.set(session.user.id, 'session', JSON.stringify({ refreshToken: session.refresh_token, userId: session.user.id }));
          }
          return undefined;
        })
        .catch(() => undefined);
    }
  });
  return () => data.subscription.unsubscribe();
}

/** A Supabase client that holds a valid session for `userId`, restoring it from the secure store if needed. */
export async function cloudClientFor(userId: string): Promise<SupabaseClient | null> {
  const client = getSupabase();
  if (!client) return null;
  const current = await client.auth.getSession(); // refreshes an expired access token itself
  if (current.data.session?.user.id === userId) return client;
  try {
    const stored = await credentialStore.get(userId, 'session');
    if (!stored) return null;
    const refreshToken = (JSON.parse(stored) as { refreshToken?: string }).refreshToken;
    if (!refreshToken) return null;
    const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });
    if (error || data.session?.user.id !== userId) return null;
    return client;
  } catch {
    return null;
  }
}

let running = false;
let again = false;

/** Queue anything new and send what is due. Safe to call at any time; overlapping calls are merged. */
export async function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  running = true;
  const status = useSyncStatus.getState();
  try {
    const owner = await identityRepository.ensureActiveOwner();
    if (owner.kind !== 'account') return status.set({ state: 'signed-out' });
    const client = await cloudClientFor(owner.id);
    if (!client) return status.set({ state: 'signed-out' });

    status.set({ state: 'syncing' });
    const { db } = await getDatabase();
    await queueOwnerData(db, { ownerId: owner.id, userId: owner.id, now: new Date().toISOString(), newId: randomUUID });
    const result = await drain(db, {
      ownerId: owner.id,
      now: new Date(),
      transport: createCloudTransport(client as unknown as CloudClient),
      backupAllowed: true,
    });
    const counts = await outboxCounts(db, owner.id);
    status.set({
      state: result.actionRequired > 0 || counts.ACTION_REQUIRED > 0 ? 'error' : 'idle',
      pending: counts.PENDING,
      needsAttention: counts.ACTION_REQUIRED,
      lastSyncedAt: new Date().toISOString(),
    });
  } catch (error) {
    log.warn('sync failed', error);
    status.set({ state: 'error' });
  } finally {
    running = false;
    if (again) {
      again = false;
      setTimeout(() => void syncNow(), 1500);
    }
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Ask for a sync soon (debounced). Used after every save so the cloud copy follows quickly. */
export function requestSync(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), 800);
}

/** Start syncing now, whenever the app comes back to the front, and every minute while it is open. */
export function startCloudSyncLoop(): () => void {
  void syncNow();
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') void syncNow();
  });
  const interval = setInterval(() => void syncNow(), 60_000);
  const stopTokens = watchCloudTokens();
  return () => {
    sub.remove();
    clearInterval(interval);
    stopTokens();
  };
}
