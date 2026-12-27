import { accountSession } from '@/core/auth/account-session';
import { identityRepository } from '@/core/identity/identity-repository';
import { deleteOwnerData } from '@/core/privacy/local-data';
import { getDatabase } from '@/core/storage/database';
import { deleteAllBhajanFiles } from '@/features/bhajan/bhajan-files';
import { deleteAllPhotoFiles } from '@/features/yatra/photo-service';
import { useIdentityStore } from '@/stores/identity-store';
import { useYatraStore } from '@/stores/yatra-store';
import { deleteAccountAndLocalData, type DeleteAccountOutcome } from './delete-account-actions';

/** Deletes the signed-in account and this device's data for it. Navigation and toasts stay with the screen. */
export function deleteMyAccount(): Promise<DeleteAccountOutcome> {
  return deleteAccountAndLocalData({
    activeOwnerId: async () => (await identityRepository.ensureActiveOwner()).id,
    deleteCloudAccount: () => accountSession.deleteAccount(),
    clearLocalData: async (ownerId) => {
      const { db } = await getDatabase();
      await deleteOwnerData(db, ownerId);
      deleteAllPhotoFiles(ownerId);
      deleteAllBhajanFiles(ownerId);
      useYatraStore.getState().reset();
    },
    rehydrateIdentity: () => useIdentityStore.getState().hydrate(),
  });
}
