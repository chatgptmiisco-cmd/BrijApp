import { randomUUID } from 'expo-crypto';
import { accountProfile } from '@/core/identity/account-profile';
import { isAvailable, optionalModules } from '@/core/native/optional-modules';
import { cloudClientFor } from '@/core/sync/cloud-sync';
import { createLogger } from '@/core/telemetry/logger';

const log = createLogger('avatar');
const ROOT = 'profile-photos';
const EDGE = 512;
const BUCKET = 'avatars';

/** Fixed path per account: a re-upload overwrites it, so the cloud never holds more than one old photo. */
function cloudPath(ownerId: string): string {
  return `${ownerId}/avatar.jpg`;
}

/**
 * Uploads the saved photo to the signed-in person's own storage folder (best effort: a guest owner, a
 * missing session or no network just leaves the local copy as the only one; nothing here blocks the UI).
 */
async function uploadToCloud(ownerId: string, fileName: string): Promise<void> {
  try {
    const client = await cloudClientFor(ownerId);
    if (!client) return; // guest owner, or no live/restorable session: nothing to upload to
    const FS = optionalModules.fileSystem();
    const dir = ownerDirectory(ownerId);
    if (!FS || !dir) return;
    const bytes = await new FS.File(dir, fileName).arrayBuffer();
    const { error } = await client.storage.from(BUCKET).upload(cloudPath(ownerId), bytes, {
      contentType: 'image/jpeg',
      upsert: true,
    });
    if (error) log.warn('could not upload the profile photo', error);
  } catch (error) {
    log.warn('could not upload the profile photo', error);
  }
}

/** Removes the cloud copy (best effort; a guest owner or missing session is a normal no-op). */
async function removeFromCloud(ownerId: string): Promise<void> {
  try {
    const client = await cloudClientFor(ownerId);
    if (!client) return;
    await client.storage.from(BUCKET).remove([cloudPath(ownerId)]);
  } catch (error) {
    log.warn('could not remove the cloud profile photo', error);
  }
}

/**
 * When this phone has no local copy but the account has one saved to the cloud (a reinstall or a new
 * phone), downloads it once and caches it under the usual local file name. Best effort and silent:
 * no cloud copy, no session or no network all just mean the picture stays blank, same as today.
 */
export async function restoreAvatarFromCloud(ownerId: string): Promise<string | null> {
  const FS = optionalModules.fileSystem();
  const dir = ownerDirectory(ownerId);
  if (!FS || !dir) return null;
  try {
    const client = await cloudClientFor(ownerId);
    if (!client) return null;
    const { data, error } = await client.storage.from(BUCKET).download(cloudPath(ownerId));
    if (error || !data) return null;
    const bytes = new Uint8Array(await data.arrayBuffer());
    dir.create({ intermediates: true, idempotent: true });
    const fileName = `avatar-${randomUUID()}.jpg`;
    const file = new FS.File(dir, fileName);
    file.create({ intermediates: true });
    file.write(bytes);
    await accountProfile.setPhoto(ownerId, fileName);
    return fileName;
  } catch (error) {
    log.warn('could not restore the profile photo from the cloud', error);
    return null;
  }
}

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
 * (re-encoding drops the original's metadata such as location). It is saved on this phone first, so the
 * picture shows at once; a signed-in account's copy is then uploaded to its own private storage folder
 * in the background (best effort — see uploadToCloud). A guest has no cloud account, so theirs always
 * stays phone-only. The previous photo file is deleted once the new one is saved.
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
    await new FS.File(saved.uri).copy(new FS.File(dir, fileName));
    await accountProfile.setPhoto(ownerId, fileName);
    deleteFile(ownerId, previous);
    void uploadToCloud(ownerId, fileName);
    return { ok: true, fileName };
  } catch (error) {
    log.warn('could not save the profile photo', error);
    return { ok: false, reason: 'FAILED' };
  }
}

export async function removeAvatar(ownerId: string, current: string | null): Promise<void> {
  await accountProfile.setPhoto(ownerId, null);
  deleteFile(ownerId, current);
  void removeFromCloud(ownerId);
}
