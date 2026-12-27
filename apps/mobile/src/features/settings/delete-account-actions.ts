/**
 * The one copy of "delete my account" shared by the phone and web Settings screens: delete the cloud
 * account (self only), then clear what this device holds for that person. Collaborators are injected so
 * the ordering and error handling are testable without React Native; `delete-account-service.ts` wires the real ones.
 */
export type DeleteAccountOutcome = 'deleted' | 'journey-open' | 'failed';

export interface DeleteAccountDeps {
  activeOwnerId(): Promise<string>;
  deleteCloudAccount(): Promise<{ ok: true } | { ok: false; reason?: string }>;
  clearLocalData(ownerId: string): Promise<void>;
  rehydrateIdentity(): Promise<void>;
}

export async function deleteAccountAndLocalData(deps: DeleteAccountDeps): Promise<DeleteAccountOutcome> {
  try {
    const ownerId = await deps.activeOwnerId();
    const r = await deps.deleteCloudAccount();
    if (!r.ok) return r.reason === 'journey-open' ? 'journey-open' : 'failed';
    try {
      await deps.clearLocalData(ownerId);
    } catch {
      // The account is already gone server-side; a leftover local cache is cleaned up at next sign-in.
    }
    await deps.rehydrateIdentity();
    return 'deleted';
  } catch {
    return 'failed';
  }
}
