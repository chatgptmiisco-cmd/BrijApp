import { randomUUID } from 'expo-crypto';
import { getDatabase } from '@/core/storage/database';
import { isAvailable, optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { addPhoto, listPhotos, MAX_PHOTOS_PER_JOURNEY, removePhoto, type PhotoRecord } from './media-sql';

const log = createLogger('photos');
const MAX_EDGE = 1600;
const ROOT = 'journey-photos';

export type AddPhotoOutcome =
  | { ok: true; photo: PhotoRecord }
  | { ok: false; reason: 'UNAVAILABLE' | 'CANCELLED' | 'LIMIT' | 'NO_SUCH_JOURNEY' | 'FAILED' };

/** True only when this build contains the picker, image tools and file system (else the UI says so). */
export function photosAvailable(): boolean {
  return isAvailable('imagePicker') && isAvailable('imageManipulator') && isAvailable('fileSystem');
}

function ownerDirectory(ownerId: string) {
  const FS = optionalModules.fileSystem();
  if (!FS) return null;
  return new FS.Directory(FS.Paths.document, ROOT, ownerId);
}

/** The on-disk URI for a stored photo, or null when unavailable. The name is validated by the database. */
export function photoUri(ownerId: string, fileName: string): string | null {
  const FS = optionalModules.fileSystem();
  const dir = ownerDirectory(ownerId);
  if (!FS || !dir) return null;
  try {
    return new FS.File(dir, fileName).uri;
  } catch {
    return null;
  }
}

/**
 * Lets the person choose a photo from the library, shrinks it to at most 1600 px on the long edge and
 * re-encodes it as JPEG. Re-encoding drops the original file's metadata, so the stored copy carries no
 * GPS location or camera details (YAT-05). The photo stays on this phone; nothing is uploaded.
 */
export async function pickAndAddPhoto(ownerId: string, sessionId: string): Promise<AddPhotoOutcome> {
  const Picker = optionalModules.imagePicker();
  const Manip = optionalModules.imageManipulator();
  const FS = optionalModules.fileSystem();
  const dir = ownerDirectory(ownerId);
  if (!Picker || !Manip || !FS || !dir) return { ok: false, reason: 'UNAVAILABLE' };
  try {
    const { db } = await getDatabase();
    if ((await listPhotos(db, ownerId, sessionId)).length >= MAX_PHOTOS_PER_JOURNEY) {
      return { ok: false, reason: 'LIMIT' };
    }

    const picked = await Picker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 1,
      exif: false,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return { ok: false, reason: 'CANCELLED' };

    const context = Manip.ImageManipulator.manipulate(asset.uri);
    const longEdge = Math.max(asset.width, asset.height);
    if (longEdge > MAX_EDGE) {
      context.resize(asset.width >= asset.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
    }
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({ format: Manip.SaveFormat.JPEG, compress: 0.8 });

    dir.create({ intermediates: true, idempotent: true });
    const id = randomUUID();
    const fileName = `${id}.jpg`;
    const dest = new FS.File(dir, fileName);
    await new FS.File(saved.uri).copy(dest);

    const photo: PhotoRecord = {
      id,
      sessionId,
      fileName,
      width: saved.width,
      height: saved.height,
      bytes: dest.size,
      createdAt: new Date().toISOString(),
    };
    const result = await addPhoto(db, ownerId, photo);
    if (!result.ok) {
      try {
        dest.delete();
      } catch {
        // nothing to clean up
      }
      return { ok: false, reason: result.reason === 'LIMIT' ? 'LIMIT' : 'NO_SUCH_JOURNEY' };
    }
    return { ok: true, photo };
  } catch (error) {
    log.warn('could not add the photo', error);
    return { ok: false, reason: 'FAILED' };
  }
}

/** Removes one photo (record first, then its file). Returns false if it was not found. */
export async function removeJourneyPhoto(ownerId: string, photoId: string): Promise<boolean> {
  const { db } = await getDatabase();
  const name = await removePhoto(db, ownerId, photoId);
  if (!name) return false;
  deletePhotoFiles(ownerId, [name]);
  return true;
}

/** Deletes specific photo files. Never throws: a missing file is not an error. */
export function deletePhotoFiles(ownerId: string, fileNames: readonly string[]): void {
  const FS = optionalModules.fileSystem();
  const dir = ownerDirectory(ownerId);
  if (!FS || !dir) return;
  for (const name of fileNames) {
    try {
      const file = new FS.File(dir, name);
      if (file.exists) file.delete();
    } catch (error) {
      log.warn('could not delete a photo file', error);
    }
  }
}

/** Deletes every photo file of an owner (used when all data on this phone is deleted). */
export function deleteAllPhotoFiles(ownerId: string): void {
  const dir = ownerDirectory(ownerId);
  try {
    if (dir?.exists) dir.delete();
  } catch (error) {
    log.warn('could not delete the photo folder', error);
  }
}
