import { create } from 'zustand';
import { identityRepository } from '@/core/identity/identity-repository';
import { createLogger } from '@/core/telemetry/logger';
import { type OwnerKind } from '@mera-braj/domain';

const log = createLogger('identity');

interface IdentityState {
  readonly hydrated: boolean;
  /** Active local owner. Null only before hydration or if the local database is unavailable. */
  readonly ownerId: string | null;
  readonly kind: OwnerKind | null;
  hydrate(): Promise<void>;
}

/**
 * The active owner of this device's private data. Guest by default; phone sign-in (Phase 04) will
 * switch it through `ownerLifecycle` so every owner-scoped service tears down first.
 */
export const useIdentityStore = create<IdentityState>()((set) => ({
  hydrated: false,
  ownerId: null,
  kind: null,
  async hydrate() {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      set({ hydrated: true, ownerId: owner.id, kind: owner.kind });
    } catch (error) {
      // The app still runs (browse-only); features needing an owner stay unavailable.
      log.error('could not establish local owner', error);
      set({ hydrated: true, ownerId: null, kind: null });
    }
  },
}));
