import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';

const log = createLogger('export');

export type ExportFileResult = 'shared' | 'unavailable' | 'failed';

/**
 * Writes the export to a temporary file and opens the system share sheet on it, so the FULL export
 * (including every recorded GPS point) can be shared regardless of size. Returns `unavailable` when
 * this build has no file-system or sharing module (the caller then falls back to sharing text).
 * The temporary file is removed afterwards, best effort; it lives in the cache directory only.
 */
export async function shareExportFile(text: string, fileName: string): Promise<ExportFileResult> {
  const FS = optionalModules.fileSystem();
  const Sharing = optionalModules.sharing();
  if (!FS || !Sharing) return 'unavailable';
  try {
    if (!(await Sharing.isAvailableAsync())) return 'unavailable';
    const file = new FS.File(FS.Paths.cache, fileName);
    if (file.exists) file.delete();
    file.create();
    file.write(text);
    try {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: fileName,
      });
    } finally {
      try {
        if (file.exists) file.delete();
      } catch {
        // cache files are cleaned by the OS anyway
      }
    }
    return 'shared';
  } catch (error) {
    log.warn('could not share the export file', error);
    return 'failed';
  }
}
