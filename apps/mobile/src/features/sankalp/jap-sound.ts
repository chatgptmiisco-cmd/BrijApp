import type { SqlExecutor } from '../../core/storage/migrations.ts';
import { japNameByKey, type JapNameKey } from './jap-names.ts';

/**
 * Naam Jap sound: every tap on the bead says the chosen name once ("Ram"). The voice is either the person's OWN
 * recording of that name (kept only on this phone) or the phone's built-in text-to-speech voice. Choices are kept
 * in the owner's local preferences (they are removed with the rest of their data) and never change the counts.
 */
export type JapSoundSource = 'voice' | 'phone';

export interface JapSoundSettings {
  /** Sound on/off for the whole page. On by default. */
  readonly enabled: boolean;
  /** The source asked for, per name. A name without an own recording always uses the phone voice. */
  readonly source: Readonly<Partial<Record<JapNameKey, JapSoundSource>>>;
}

export const DEFAULT_JAP_SOUND: JapSoundSettings = { enabled: true, source: {} };

const ENABLED_KEY = 'jap.sound.enabled';
const SOURCE_PREFIX = 'jap.sound.source.';

/** Own recording only when it was asked for AND the file exists; otherwise the phone voice. */
export function resolveSource(preferred: JapSoundSource | undefined, hasVoice: boolean): JapSoundSource {
  return preferred === 'voice' && hasVoice ? 'voice' : 'phone';
}

/**
 * What the phone's voice is asked to say. Always the Devanagari spelling with a Hindi voice, whatever language the
 * app is in: it is the pronunciation people know, and Hindi voices are on almost every phone (Gujarati ones are not).
 */
export function speechFor(key: JapNameKey): { text: string; language: string } {
  const name = japNameByKey(key);
  return { text: name?.dev ?? key, language: 'hi-IN' };
}

export async function readJapSound(db: SqlExecutor, ownerId: string): Promise<JapSoundSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    `SELECT key, value FROM local_preferences WHERE owner_id = ? AND key LIKE 'jap.sound.%'`,
    ownerId,
  );
  let enabled = DEFAULT_JAP_SOUND.enabled;
  const source: Partial<Record<JapNameKey, JapSoundSource>> = {};
  for (const r of rows) {
    if (r.key === ENABLED_KEY) enabled = r.value !== '0';
    else if (r.key.startsWith(SOURCE_PREFIX)) {
      const name = japNameByKey(r.key.slice(SOURCE_PREFIX.length));
      if (name && (r.value === 'voice' || r.value === 'phone')) source[name.key] = r.value;
    }
  }
  return { enabled, source };
}

async function put(db: SqlExecutor, ownerId: string, key: string, value: string, nowIso: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO local_preferences (owner_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(owner_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    ownerId,
    key,
    value,
    nowIso,
  );
}

export const writeJapSoundEnabled = (db: SqlExecutor, ownerId: string, enabled: boolean, nowIso: string) =>
  put(db, ownerId, ENABLED_KEY, enabled ? '1' : '0', nowIso);

export const writeJapSoundSource = (db: SqlExecutor, ownerId: string, name: JapNameKey, source: JapSoundSource, nowIso: string) =>
  put(db, ownerId, `${SOURCE_PREFIX}${name}`, source, nowIso);
