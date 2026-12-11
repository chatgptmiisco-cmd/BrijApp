import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';

const log = createLogger('bhajan-files');
const ROOT = 'bhajans';

function dirFor(ownerId: string) {
  const FS = optionalModules.fileSystem();
  if (!FS) return null;
  return { FS, dir: new FS.Directory(FS.Paths.document, ROOT, ownerId) };
}

/** Copies a finished recording (or a picked file) into the app's private folder. Returns its stored name. */
export function storeRecording(ownerId: string, id: string, sourceUri: string): { fileName: string; bytes: number } | null {
  const d = dirFor(ownerId);
  if (!d) return null;
  try {
    d.dir.create({ intermediates: true, idempotent: true });
    const ext = /\.(m4a|aac|mp3|wav|mp4|3gp|caf)$/i.exec(sourceUri.split('?')[0] ?? '')?.[1]?.toLowerCase() ?? 'm4a';
    const fileName = `${id}.${ext}`;
    const dest = new d.FS.File(d.dir, fileName);
    new d.FS.File(sourceUri).copy(dest);
    return { fileName, bytes: dest.size };
  } catch (error) {
    log.warn('could not store the recording', error);
    return null;
  }
}

export function recordingUri(ownerId: string, fileName: string): string | null {
  const d = dirFor(ownerId);
  if (!d || fileName.includes('/')) return null;
  try {
    return new d.FS.File(d.dir, fileName).uri;
  } catch {
    return null;
  }
}

/** Size in bytes of a stored file; 0 when it is missing or cannot be read. */
export function fileSize(ownerId: string, fileName: string): number {
  const d = dirFor(ownerId);
  if (!d || fileName.includes('/')) return 0;
  try {
    const f = new d.FS.File(d.dir, fileName);
    return f.exists ? f.size : 0;
  } catch {
    return 0;
  }
}

export function deleteRecordingFile(ownerId: string, fileName: string): void {
  const d = dirFor(ownerId);
  if (!d || fileName.includes('/')) return;
  try {
    const f = new d.FS.File(d.dir, fileName);
    if (f.exists) f.delete();
  } catch (error) {
    log.warn('could not delete a recording file', error);
  }
}

/** The raw bytes of a stored recording, for the private upload. */
export async function readRecordingBytes(ownerId: string, fileName: string): Promise<ArrayBuffer | null> {
  const d = dirFor(ownerId);
  if (!d || fileName.includes('/')) return null;
  try {
    const f = new d.FS.File(d.dir, fileName);
    return f.exists ? await f.arrayBuffer() : null;
  } catch (error) {
    log.warn('could not read the recording', error);
    return null;
  }
}

/** Downloads a finished song (a short-lived signed address) into the private folder. Returns its file name, or null. */
export async function downloadGeneratedSong(ownerId: string, jobId: string, url: string): Promise<string | null> {
  const d = dirFor(ownerId);
  if (!d) return null;
  try {
    d.dir.create({ intermediates: true, idempotent: true });
    const fileName = `song-${jobId}.mp3`;
    const dest = new d.FS.File(d.dir, fileName);
    if (dest.exists) dest.delete();
    await d.FS.File.downloadFileAsync(url, dest);
    return fileName;
  } catch (error) {
    log.warn('could not download the finished song', error);
    return null;
  }
}

/** Where an on-device song will be written. The folder exists; the engine writes the file atomically. */
export function localSongTarget(ownerId: string, jobId: string): { uri: string; fileName: string } | null {
  const d = dirFor(ownerId);
  if (!d) return null;
  try {
    d.dir.create({ intermediates: true, idempotent: true });
    const fileName = `song-${jobId}.m4a`;
    return { uri: new d.FS.File(d.dir, fileName).uri, fileName };
  } catch (error) {
    log.warn('could not prepare the song folder', error);
    return null;
  }
}

/** Removes every bhajan file of an owner (Delete my data). Never throws. */
export function deleteAllBhajanFiles(ownerId: string): void {
  const d = dirFor(ownerId);
  if (!d) return;
  try {
    if (d.dir.exists) d.dir.delete();
  } catch (error) {
    log.warn('could not delete the bhajan folder', error);
  }
}
