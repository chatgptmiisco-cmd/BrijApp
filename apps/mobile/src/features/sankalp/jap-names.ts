import type { SqlExecutor } from '../../core/storage/migrations.ts';

/**
 * The names a person can chant on the Naam Jap page, and which one a goal uses. The choice is saved per goal in
 * the owner's local preferences (it removes with the rest of their data); it changes only how the page looks and
 * never the counts. `palette` colours are used on light themes only.
 */
export type JapNameKey = 'radha' | 'krishna' | 'ram' | 'shiv' | 'hanuman';
export type JapMotif = 'lotus' | 'bow' | 'spark';

export interface JapName {
  readonly key: JapNameKey;
  readonly dev: string;
  readonly gu: string;
  readonly lat: string;
  readonly motif: JapMotif;
  readonly aura: string;
  readonly wash: string;
  readonly d1: string;
  readonly d2: string;
  readonly bead: string;
  readonly glow: string;
  readonly ring: string;
}

export const JAP_NAMES: readonly JapName[] = [
  { key: 'radha', dev: 'राधा', gu: 'રાધા', lat: 'Radha', motif: 'lotus', aura: '#F2A4B8', wash: '#F9DCDC', d1: '#A62A44', d2: '#6E1A2A', bead: '#8C1F30', glow: '#FFE2E8', ring: '#F4B7C5' },
  { key: 'krishna', dev: 'कृष्ण', gu: 'કૃષ્ણ', lat: 'Krishna', motif: 'lotus', aura: '#96AAE6', wash: '#DDE3F4', d1: '#3E4F9A', d2: '#222C63', bead: '#2F3F86', glow: '#E4EAFF', ring: '#AEBDEB' },
  { key: 'ram', dev: 'राम', gu: 'રામ', lat: 'Ram', motif: 'bow', aura: '#FAB860', wash: '#FBE3C0', d1: '#C2501F', d2: '#7E2A0E', bead: '#B8481C', glow: '#FFECBE', ring: '#F6C98A' },
  { key: 'shiv', dev: 'शिव', gu: 'શિવ', lat: 'Shiv', motif: 'spark', aura: '#BEC8D7', wash: '#E3E6EC', d1: '#4A5A6E', d2: '#2A3442', bead: '#3C4B5E', glow: '#EEF3FA', ring: '#C5CEDB' },
  { key: 'hanuman', dev: 'हनुमान', gu: 'હનુમાન', lat: 'Hanuman', motif: 'spark', aura: '#FF8C50', wash: '#FADBC8', d1: '#D2561E', d2: '#8A2A0C', bead: '#C2481A', glow: '#FFE6CC', ring: '#F7B88E' },
];

export function japNameByKey(key: string | null | undefined): JapName | undefined {
  return JAP_NAMES.find((n) => n.key === key);
}

/** The name the goal's own title points to (for example "Ram naam jap"), else Radha. */
export function defaultJapName(title: string): JapName {
  const t = title.toLowerCase();
  const pick = (key: JapNameKey) => japNameByKey(key) as JapName;
  if (/radha|राधा|રાધા/.test(t)) return pick('radha');
  if (/krishna|krsna|kanha|कृष्ण|કૃષ્ણ/.test(t)) return pick('krishna');
  if (/\bram\b|राम|રામ/.test(t)) return pick('ram');
  if (/shiv|mahadev|शिव|શિવ/.test(t)) return pick('shiv');
  if (/hanuman|हनुमान|હનુમાન/.test(t)) return pick('hanuman');
  return pick('radha');
}

/** The name in the script of the interface language: Gujarati for Gujarati, Devanagari otherwise. */
export function japNameScript(name: JapName, language: string): string {
  return language === 'gu' ? name.gu : name.dev;
}

/** Latin spelling, shown only where the interface is Latin script (English, Hinglish). */
export function japNameLatin(name: JapName, language: string): string | null {
  return language === 'en' || language === 'hinglish' ? name.lat : null;
}

const key = (goalId: string) => `jap.name.${goalId}`.slice(0, 120);

export async function readJapName(db: SqlExecutor, ownerId: string, goalId: string): Promise<JapNameKey | null> {
  const rows = await db.getAllAsync<{ value: string }>(
    'SELECT value FROM local_preferences WHERE owner_id = ? AND key = ?',
    ownerId,
    key(goalId),
  );
  return japNameByKey(rows[0]?.value)?.key ?? null;
}

export async function writeJapName(db: SqlExecutor, ownerId: string, goalId: string, name: JapNameKey, nowIso: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO local_preferences (owner_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(owner_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    ownerId,
    key(goalId),
    name,
    nowIso,
  );
}
