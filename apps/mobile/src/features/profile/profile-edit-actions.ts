/**
 * The one copy of the profile-edit behaviour shared by the phone and web screens: loading the profile
 * (restoring a saved picture for a signed-in person who has none locally) and saving the name.
 * Collaborators are injected so the sequence is testable without React Native; `profile-edit-service.ts` wires the real ones.
 */
export interface EditableProfile {
  name: string | null;
  photo: string | null;
}

export interface ProfileEditDeps<P extends EditableProfile> {
  loadProfile(ownerId: string): Promise<P>;
  restorePhoto(ownerId: string): Promise<string | null>;
  setName(ownerId: string, name: string): Promise<unknown>;
  /** Best effort copy of the name onto the person's own cloud account row; may throw or return nothing. */
  saveNameToCloud(ownerId: string, name: string): Promise<void>;
}

/** Cloud copies of the display name are capped at 80 characters. */
export const CLOUD_NAME_LIMIT = 80;

/**
 * Loads the profile and calls `onProfile` with it straight away, then again with the restored picture
 * when the person is signed in and has no local photo (reinstall or a new device).
 */
export async function loadEditableProfile<P extends EditableProfile>(
  deps: ProfileEditDeps<P>,
  ownerId: string,
  signedIn: boolean,
  onProfile: (p: P) => void,
): Promise<void> {
  const p = await deps.loadProfile(ownerId);
  onProfile(p);
  if (signedIn && !p.photo) {
    const restored = await deps.restorePhoto(ownerId).catch(() => null);
    if (restored) onProfile({ ...p, photo: restored });
  }
}

export type SaveNameOutcome = 'saved' | 'empty' | 'failed';

/** Trims and validates the name, stores it on this device, then (best effort, not awaited) on the account. */
export async function saveProfileName<P extends EditableProfile>(deps: ProfileEditDeps<P>, ownerId: string, rawName: string): Promise<SaveNameOutcome> {
  const clean = rawName.trim();
  if (clean.length === 0) return 'empty';
  try {
    await deps.setName(ownerId, clean);
  } catch {
    return 'failed';
  }
  void deps.saveNameToCloud(ownerId, clean.slice(0, CLOUD_NAME_LIMIT)).catch(() => undefined);
  return 'saved';
}
