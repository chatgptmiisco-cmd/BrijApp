import { randomUUID } from 'expo-crypto';
import { accountProfile } from '@/core/identity/account-profile';
import { isAvailable, optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';

const log = createLogger('avatar');
const ROOT = 'profile-photos';
const EDGE = 512;

export type AvatarOutcome =
  | { ok: true; fileName: string }
  | { ok: false; reason: 'UNAVAILABLE' | 'CANCELLED' | 'FAILED' };

export function avatarAvailable(): boolean {
  return isAvailable('imagePicker') && isAvailable('imageManipulator') && isAvailable('fileSystem');
}

function ownerDirectory(ownerId: string) {
  const FS = optionalModules.fileSystem();
  return FS ? new FS.Directory(FS.Paths.document, ROOT, ownerId) : null;
}

/** On-disk address of the stored profile photo, or null. The file name is one this app generated. */
export function avatarUri(ownerId: string, fileName: string | null): string | null {
  const FS = optionalModules.fileSystem();
  const dir = ownerDirectory(ownerId);
  if (!FS || !dir || !fileName || !/^avatar-[0-9a-f-]{36}\.jpg$/.test(fileName)) return null;
  try {
    return new FS.File(dir, fileName).uri;
  } catch {
    return null;
  }
}

function deleteFile(ownerId: string, fileName: string | null): void {
  const FS = optionalModules.fileSystem();
  const dir = ownerDirectory(ownerId);
  if (!FS || !dir || !fileName) return;
  try {
    const f = new FS.File(dir, fileName);
    if (f.exists) f.delete();
  } catch (error) {
    log.warn('could not delete the old profile photo', error);
  }
}

/**
 * Lets the person choose a photo, crops it square, shrinks it to 512 px and re-encodes it as JPEG
 * (re-encoding drops the original's metadata such as location). It stays on this phone, under the
 * signed-in owner; nothing is uploaded. The previous photo file is deleted once the new one is saved.
 */
export async function pickAvatar(ownerId: string, previous: string | null): Promise<AvatarOutcome> {
  const Picker = optionalModules.imagePicker();
  const Manip = optionalModules.imageManipulator();
  const FS = optionalModules.fileSystem();
  const dir = ownerDirectory(ownerId);
  if (!Picker || !Manip || !FS || !dir) return { ok: false, reason: 'UNAVAILABLE' };
  try {
    const picked = await Picker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
      exif: false,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return { ok: false, reason: 'CANCELLED' };

    const context = Manip.ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > EDGE) {
      context.resize(asset.width >= asset.height ? { width: EDGE } : { height: EDGE });
    }
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({ format: Manip.SaveFormat.JPEG, compress: 0.85 });

    dir.create({ intermediates: true, idempotent: true });
    const fileName = `avatar-${randomUUID()}.jpg`;
    new FS.File(saved.uri).copy(new FS.File(dir, fileName));
    await accountProfile.setPhoto(ownerId, fileName);
    deleteFile(ownerId, previous);
    return { ok: true, fileName };
  } catch (error) {
    log.warn('could not save the profile photo', error);
    return { ok: false, reason: 'FAILED' };
  }
}

export async function removeAvatar(ownerId: string, current: string | null): Promise<void> {
  await accountProfile.setPhoto(ownerId, null);
  deleteFile(ownerId, current);
}
