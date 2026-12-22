import { randomUUID } from 'expo-crypto';
import { createLogger } from '@/core/telemetry/logger';
import { createBhajanCloud } from './bhajan-cloud';
import { optionalModules } from '@/core/native/optional-modules';
import { deleteRecordingFile, downloadGeneratedSong, fileSize, localSongTarget, readRecordingBytes, recordingUri } from './bhajan-files';
import { createGenerationEngine } from './bhajan-generation';
import { bhajanJobRepository } from './bhajan-job-repository';
import { createLocalGenerationEngine } from './local-generation';
import { bhajanRepository } from './bhajan-repository';

const log = createLogger('bhajan-gen');

export const bhajanCloud = createBhajanCloud();

/** The one generation engine of the app: real Supabase, real files, real database. Nothing in it is mocked. */
export const bhajanEngine = createGenerationEngine({
  cloud: bhajanCloud,
  store: bhajanJobRepository,
  bhajan: async (ownerId, id) => {
    const b = await bhajanRepository.get(ownerId, id);
    return b ? { id: b.id, title: b.title, fileName: b.fileName, durationMs: b.durationMs, settings: b.settings, lyrics: b.lyrics } : null;
  },
  files: { read: readRecordingBytes, saveOutput: downloadGeneratedSong },
  uuid: randomUUID,
  now: () => new Date().toISOString(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  language: () => 'hi',
  log: { warn: (m, e) => log.warn(m, e), error: (m, e) => log.error(m, e) },
});

/**
 * "My own voice" is made on the phone: no network, account, server job or quota. The engine is looked up each time, so a
 * phone that gets the new app build starts working without a restart of this file's logic. `null` = older build.
 */
export const localEngine = createLocalGenerationEngine({
  store: bhajanJobRepository,
  bhajan: async (ownerId, id) => {
    const b = await bhajanRepository.get(ownerId, id);
    return b ? { id: b.id, title: b.title, fileName: b.fileName, durationMs: b.durationMs, settings: b.settings, lyrics: b.lyrics } : null;
  },
  get native() {
    const m = optionalModules.bhajanEngine();
    return m ? { generate: m.BhajanEngine.generate, cancel: m.BhajanEngine.cancel, onProgress: m.BhajanEngine.onProgress } : null;
  },
  files: { sourceUri: recordingUri, target: localSongTarget, remove: deleteRecordingFile, size: fileSize },
  uuid: randomUUID,
  now: () => new Date().toISOString(),
  log: { warn: (m, e) => log.warn(m, e), error: (m, e) => log.error(m, e) },
});
