import { accountProfile, type AccountProfile } from '@/core/identity/account-profile';
import { cloudClientFor } from '@/core/sync/cloud-sync';
import { restoreAvatarFromCloud } from './avatar-service';
import { loadEditableProfile, saveProfileName as saveProfileNameWith, type ProfileEditDeps, type SaveNameOutcome } from './profile-edit-actions';

const deps: ProfileEditDeps<AccountProfile> = {
  loadProfile: (ownerId) => accountProfile.load(ownerId),
  restorePhoto: (ownerId) => restoreAvatarFromCloud(ownerId),
  setName: (ownerId, name) => accountProfile.setName(ownerId, name),
  saveNameToCloud: async (ownerId, name) => {
    try {
      const client = await cloudClientFor(ownerId);
      await client?.from('profiles').update({ display_name: name }).eq('id', ownerId);
    } catch {
      /* the name is saved on this device either way */
    }
  },
};

/** Phone and web Edit profile: load now and again when a saved picture is restored. Rejects when the profile cannot be read. */
export function loadProfileForEdit(ownerId: string, signedIn: boolean, onProfile: (p: AccountProfile) => void): Promise<void> {
  return loadEditableProfile(deps, ownerId, signedIn, onProfile);
}

export function saveProfileName(ownerId: string, name: string): Promise<SaveNameOutcome> {
  return saveProfileNameWith(deps, ownerId, name);
}
