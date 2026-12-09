import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import {
  foldConsent,
  NO_CONSENT,
  type ConsentEvent,
  type ConsentPurpose,
  type ConsentState,
} from '@/core/consent/consent';
import { consentRepository } from '@/core/consent/consent-repository';
import { createLogger } from '@/core/telemetry/logger';
import { useIdentityStore } from '@/stores/identity-store';

const log = createLogger('consent');

/**
 * Version label of the in-app explanation shown with each choice. The legally reviewed privacy
 * notice does not exist yet; every event records this draft label so the ledger stays accurate
 * about what the user actually saw (replace with the reviewed notice version, see
 * docs/KNOWN_LIMITATIONS.md).
 */
export const CONSENT_NOTICE_VERSION = 'draft-1';

interface ConsentStoreState {
  readonly state: ConsentState;
  readonly loadedForOwner: string | null;
  load(ownerId: string): Promise<void>;
  /** Persists first, then updates state. Throws if the choice could not be stored. */
  setPurpose(purpose: ConsentPurpose, granted: boolean, source: string): Promise<ConsentEvent>;
}

export const useConsentStore = create<ConsentStoreState>()((set, get) => ({
  state: NO_CONSENT,
  loadedForOwner: null,

  async load(ownerId) {
    try {
      const events = await consentRepository.loadForOwner(ownerId);
      set({ state: foldConsent(events), loadedForOwner: ownerId });
    } catch (error) {
      // Fail closed: if the ledger cannot be read, nothing optional is treated as granted.
      log.error('could not load consent ledger', error);
      set({ state: NO_CONSENT, loadedForOwner: ownerId });
    }
  },

  async setPurpose(purpose, granted, source) {
    const ownerId = useIdentityStore.getState().ownerId;
    if (!ownerId) throw new Error('No active owner; consent cannot be recorded');
    const event: ConsentEvent = {
      id: randomUUID(),
      purpose,
      action: granted ? 'grant' : 'withdraw',
      noticeVersion: CONSENT_NOTICE_VERSION,
      source,
      occurredAt: new Date().toISOString(),
    };
    await consentRepository.append(ownerId, event); // durable before the UI changes
    set({ state: { ...get().state, [purpose]: granted } });
    return event;
  },
}));
