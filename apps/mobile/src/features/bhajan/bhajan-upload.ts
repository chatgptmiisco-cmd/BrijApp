import { randomUUID } from 'expo-crypto';
import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { defaultSettings } from './bhajan-catalogue';
import { storeRecording } from './bhajan-files';
import { MAX_RECORDING_MS, MAX_UPLOAD_BYTES } from './bhajan-format';
import { bhajanRepository } from './bhajan-repository';

const log = createLogger('bhajan-upload');

export type UploadOutcome =
  | { ok: true; id: string }
  | { ok: false; reason: 'CANCELLED' | 'UNAVAILABLE' | 'BAD_FILE' | 'TOO_BIG' | 'FAILED' };

/** Reads the real length of an audio file by loading it; null if it cannot be decoded. */
async function probeDurationMs(audio: typeof import('expo-audio'), uri: string): Promise<number | null> {
  const player = audio.createAudioPlayer(uri);
  try {
    for (let i = 0; i < 25; i++) {
      if (player.isLoaded && player.duration > 0) return Math.round(player.duration * 1000);
      await new Promise((r) => setTimeout(r, 120));
    }
    return null;
  } finally {
    try {
      player.remove();
    } catch {
      // nothing to release
    }
  }
}

/** Lets the person choose an audio file. The file is checked by decoding it, not by its name. */
export async function pickAndAddRecording(ownerId: string, title: (n: number) => string): Promise<UploadOutcome> {
  const picker = optionalModules.documentPicker();
  const audio = optionalModules.audio();
  if (!picker || !audio || !optionalModules.fileSystem()) return { ok: false, reason: 'UNAVAILABLE' };
  try {
    const res = await picker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, multiple: false });
    const asset = res.assets?.[0];
    if (res.canceled || !asset) return { ok: false, reason: 'CANCELLED' };
    if ((asset.size ?? 0) > MAX_UPLOAD_BYTES) return { ok: false, reason: 'TOO_BIG' };
    const ms = await probeDurationMs(audio, asset.uri);
    if (ms === null || ms < 1000) return { ok: false, reason: 'BAD_FILE' };
    if (ms > MAX_RECORDING_MS) return { ok: false, reason: 'TOO_BIG' };
    const id = randomUUID();
    const stored = storeRecording(ownerId, id, asset.uri);
    if (!stored) return { ok: false, reason: 'FAILED' };
    const n = (await bhajanRepository.list(ownerId)).length + 1;
    await bhajanRepository.add(ownerId, {
      id, title: title(n), fileName: stored.fileName, durationMs: ms, source: 'uploaded', settings: defaultSettings(),
    });
    return { ok: true, id };
  } catch (error) {
    log.warn('upload failed', error);
    return { ok: false, reason: 'FAILED' };
  }
}
