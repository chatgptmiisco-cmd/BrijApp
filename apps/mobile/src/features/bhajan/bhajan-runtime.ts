import { randomUUID } from 'expo-crypto';
import { createLogger } from '@/core/telemetry/logger';
import { createBhajanCloud } from './bhajan-cloud';
import { downloadGeneratedSong, readRecordingBytes } from './bhajan-files';
import { createGenerationEngine } from './bhajan-generation';
import { bhajanJobRepository } from './bhajan-job-repository';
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
