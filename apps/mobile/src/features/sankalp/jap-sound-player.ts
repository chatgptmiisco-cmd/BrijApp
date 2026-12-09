import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import type { JapNameKey } from './jap-names';
import { speechFor, type JapSoundSource } from './jap-sound';

const log = createLogger('jap-sound');
const ROOT = 'japsounds';

/** The person's own recording of one name. Kept only in the app's private folder on this phone, per account. */
function voiceFile(ownerId: string, name: JapNameKey) {
  const FS = optionalModules.fileSystem();
  if (!FS) return null;
  try {
    return { FS, dir: new FS.Directory(FS.Paths.document, ROOT, ownerId), fileName: `${name}.m4a` };
  } catch {
    return null;
  }
}

export function hasOwnVoice(ownerId: string, name: JapNameKey): boolean {
  const v = voiceFile(ownerId, name);
  if (!v) return false;
  try {
    const f = new v.FS.File(v.dir, v.fileName);
    return f.exists && f.size > 0;
  } catch {
    return false;
  }
}

/** Keeps a finished recording as the voice for this name. Returns false when it could not be stored. */
export function saveOwnVoice(ownerId: string, name: JapNameKey, sourceUri: string): boolean {
  const v = voiceFile(ownerId, name);
  if (!v) return false;
  try {
    v.dir.create({ intermediates: true, idempotent: true });
    const dest = new v.FS.File(v.dir, v.fileName);
    if (dest.exists) dest.delete();
    new v.FS.File(sourceUri).copy(dest);
    releasePlayer(name);
    return dest.exists && dest.size > 0;
  } catch (error) {
    log.warn('could not keep the recorded voice', error);
    return false;
  }
}

export function deleteOwnVoice(ownerId: string, name: JapNameKey): void {
  releasePlayer(name);
  const v = voiceFile(ownerId, name);
  if (!v) return;
  try {
    const f = new v.FS.File(v.dir, v.fileName);
    if (f.exists) f.delete();
  } catch (error) {
    log.warn('could not remove the recorded voice', error);
  }
}

/** One ready player per name, so a tap starts the sound at once instead of loading a file first. */
const players = new Map<string, import('expo-audio').AudioPlayer>();

function releasePlayer(name: JapNameKey) {
  const key = `${name}`;
  const p = players.get(key);
  players.delete(key);
  try {
    p?.remove();
  } catch {
    /* already released */
  }
}

function playOwnVoice(ownerId: string, name: JapNameKey): boolean {
  const audio = optionalModules.audio();
  const v = voiceFile(ownerId, name);
  if (!audio || !v) return false;
  try {
    let p = players.get(name);
    if (!p) {
      p = audio.createAudioPlayer(new v.FS.File(v.dir, v.fileName).uri);
      players.set(name, p);
    }
    void p.seekTo(0).catch(() => undefined);
    p.play();
    return true;
  } catch (error) {
    log.warn('could not play the recorded voice', error);
    releasePlayer(name);
    return false;
  }
}

function speak(name: JapNameKey): boolean {
  const Speech = optionalModules.speech();
  if (!Speech) return false;
  try {
    const { text, language } = speechFor(name);
    // A new tap replaces a name that is still being said, so fast chanting never queues up a backlog.
    void Speech.stop();
    Speech.speak(text, { language, rate: 0.85, pitch: 1.0 });
    return true;
  } catch (error) {
    log.warn('could not speak the name', error);
    return false;
  }
}

/**
 * Says the name once. Never throws and never waits: a tap must not lag. The phone's own silent/ringer setting is
 * left alone (this does not force sound through a silenced phone). If the own recording cannot play, the phone voice
 * is used, so a tap is never silent by accident.
 */
export function playJapName(ownerId: string, name: JapNameKey, source: JapSoundSource): void {
  if (source === 'voice' && playOwnVoice(ownerId, name)) return;
  speak(name);
}

/** Plays a name once for the person to hear what the choice sounds like (same path as a tap). */
export const previewJapName = playJapName;

export function stopJapSound(): void {
  for (const p of players.values()) {
    try {
      p.pause();
    } catch {
      /* released */
    }
  }
  void optionalModules.speech()?.stop();
}
