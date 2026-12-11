/**
 * Mera Bhajan: the configurable devotional styles and instruments.
 *
 * These are choices the person makes and that are SAVED WITH THEIR DRAFT. They only change a generated
 * song once a studio server is connected (see `studio-capabilities.ts`); until then the screens say so
 * and do not pretend a song was made.
 */

export type Density = 'sparse' | 'medium' | 'full';

export type InstrumentId =
  | 'harmonium' | 'tabla' | 'dholak' | 'bansuri' | 'tanpura' | 'manjira' | 'kartal' | 'mridangam'
  | 'pakhawaj' | 'sitar' | 'sarangi' | 'veena' | 'santoor' | 'violin' | 'guitar' | 'piano'
  | 'bells' | 'chorus';

export const INSTRUMENT_IDS: readonly InstrumentId[] = [
  'harmonium', 'tabla', 'dholak', 'bansuri', 'tanpura', 'manjira', 'kartal', 'mridangam', 'pakhawaj',
  'sitar', 'sarangi', 'veena', 'santoor', 'violin', 'guitar', 'piano', 'bells', 'chorus',
];

/**
 * The instruments the on-device engine really plays (procedural voices; no recordings are bundled). The app offers only
 * these for "My own voice". modules/expo-bhajan-engine keeps the same list; bhajan-catalogue.test.ts fails if they drift.
 */
export const RENDERED_INSTRUMENTS: readonly InstrumentId[] = [
  'tanpura', 'harmonium', 'tabla', 'manjira',
];

/** The few styles offered for "My own voice" in the first release (all four use only the instruments above). */
export const OWN_VOICE_STYLES: readonly StyleId[] = ['braj', 'krishna', 'radha', 'classical'];

/** The nine main devotional instruments; the rest are "more". */
export const PRIMARY_INSTRUMENTS: readonly InstrumentId[] = INSTRUMENT_IDS.slice(0, 9);

export type StyleId =
  | 'braj' | 'krishna' | 'radha' | 'temple' | 'classical' | 'mahamantra' | 'rasik' | 'morning'
  | 'aarti' | 'viraha' | 'sankirtan' | 'meditative' | 'gujarati' | 'folk' | 'acoustic' | 'ashtayam';

export interface DevotionalStyle {
  readonly id: StyleId;
  readonly instruments: readonly InstrumentId[];
  /** Beats per minute range. A free-tempo recording ignores it: the person's singing comes first. */
  readonly tempo: readonly [number, number];
  readonly density: Density;
  /** Rhythm family: free (no fixed beat), or a cycle name used only as a hint. */
  readonly rhythm: 'free' | 'keherwa' | 'dadra' | 'teen' | 'sankirtan';
  readonly vocal: 'soft' | 'classical' | 'energetic' | 'group' | 'plain';
  readonly mood: 'peaceful' | 'joyful' | 'longing' | 'meditative' | 'devotional';
  /** English prompt text for AI engines. Never mentions a real singer. */
  readonly prompt: string;
}

const s = (
  id: StyleId,
  instruments: InstrumentId[],
  tempo: [number, number],
  density: Density,
  rhythm: DevotionalStyle['rhythm'],
  vocal: DevotionalStyle['vocal'],
  mood: DevotionalStyle['mood'],
  prompt: string,
): DevotionalStyle => ({ id, instruments, tempo, density, rhythm, vocal, mood, prompt });

export const STYLES: readonly DevotionalStyle[] = [
  s('braj', ['harmonium', 'tabla', 'tanpura', 'manjira'], [70, 100], 'medium', 'keherwa', 'plain', 'devotional', 'traditional Braj devotional bhajan, heartfelt, clear pronunciation, gentle harmonium and tabla'),
  s('krishna', ['harmonium', 'bansuri', 'tanpura', 'tabla'], [60, 90], 'medium', 'dadra', 'soft', 'peaceful', 'peaceful Krishna bhajan, soft bansuri, tanpura drone, calm and sweet'),
  s('radha', ['harmonium', 'bansuri', 'tanpura', 'manjira'], [60, 90], 'medium', 'dadra', 'soft', 'devotional', 'tender Radha Rani bhajan, loving and gentle, soft harmonium and bansuri'),
  s('temple', ['harmonium', 'mridangam', 'kartal', 'bells'], [80, 120], 'full', 'sankirtan', 'group', 'joyful', 'Vrindavan temple kirtan, call and response, kartal and mridangam, sacred atmosphere'),
  s('classical', ['tanpura', 'harmonium', 'tabla', 'sarangi'], [40, 80], 'sparse', 'free', 'classical', 'meditative', 'classical Indian devotional, spacious, tanpura drone, subtle tabla'),
  s('mahamantra', ['harmonium', 'kartal', 'mridangam', 'chorus'], [80, 130], 'full', 'sankirtan', 'group', 'joyful', 'Hare Krishna maha-mantra kirtan, building energy, mridangam and kartal'),
  s('rasik', ['harmonium', 'tabla', 'tanpura', 'sarangi'], [50, 80], 'sparse', 'free', 'classical', 'longing', 'rasik bhajan, intimate and slow, expressive harmonium'),
  s('morning', ['tanpura', 'bansuri', 'harmonium', 'bells'], [50, 80], 'sparse', 'free', 'soft', 'peaceful', 'morning devotional, gentle sunrise feeling, tanpura and soft bansuri'),
  s('aarti', ['harmonium', 'dholak', 'manjira', 'bells'], [90, 130], 'full', 'keherwa', 'group', 'devotional', 'evening aarti, steady rhythm, temple bells, dholak and manjira'),
  s('viraha', ['harmonium', 'sarangi', 'tanpura', 'bansuri'], [45, 75], 'sparse', 'free', 'soft', 'longing', 'emotional viraha bhajan, yearning, slow, sarangi and bansuri'),
  s('sankirtan', ['dholak', 'kartal', 'manjira', 'harmonium'], [110, 150], 'full', 'sankirtan', 'energetic', 'joyful', 'energetic sankirtan, fast, group response, dholak and kartal'),
  s('meditative', ['tanpura', 'bells', 'bansuri'], [40, 70], 'sparse', 'free', 'soft', 'meditative', 'meditative mantra chanting, drone, very sparse, no percussion'),
  s('gujarati', ['harmonium', 'dholak', 'manjira', 'tabla'], [80, 120], 'medium', 'keherwa', 'plain', 'joyful', 'Gujarati devotional bhajan, sweet, simple, dholak and harmonium'),
  s('folk', ['dholak', 'harmonium', 'manjira', 'bansuri'], [90, 130], 'medium', 'keherwa', 'plain', 'joyful', 'folk devotional, rustic and warm, dholak and manjira'),
  s('acoustic', ['guitar', 'bansuri', 'tanpura', 'piano'], [60, 100], 'medium', 'free', 'soft', 'peaceful', 'modern acoustic devotional, soft guitar, bansuri, warm and minimal'),
  s('ashtayam', ['tanpura', 'harmonium', 'tabla', 'bansuri'], [40, 75], 'sparse', 'free', 'classical', 'devotional', 'Ashtayam-inspired devotional, slow, spacious, reverent'),
];

export const styleById = (id: string): DevotionalStyle | undefined => STYLES.find((x) => x.id === id);

export type Mode = 'own' | 'ai';
export type Enhancement = 'natural' | 'balanced' | 'studio';
export type AiVoice = 'male' | 'female' | 'duet' | 'group' | 'soft' | 'classical' | 'energetic';
export const AI_VOICES: readonly AiVoice[] = ['male', 'female', 'duet', 'group', 'soft', 'classical', 'energetic'];
export type MelodyFidelity = 'keep' | 'improve' | 'new';

/** What the person has chosen. Saved with the draft as JSON. */
export interface BhajanSettings {
  readonly styleId: StyleId;
  readonly autoInstruments: boolean;
  readonly instruments: readonly InstrumentId[];
  readonly enhancement: Enhancement;
  readonly aiVoice: AiVoice;
  readonly fidelity: MelodyFidelity;
  readonly modes: readonly Mode[];
  /** The person's own choice of musical foundation (Sa as a pitch class 0..11), set only through the optional tonic preview. */
  readonly tonicPc?: number;
  /** The person chose to keep it simple (no choice wanted): the tonic preview is not offered again for this recording. */
  readonly tonicDismissed?: boolean;
}

export function defaultSettings(styleId: StyleId = 'braj'): BhajanSettings {
  return {
    styleId,
    autoInstruments: true,
    instruments: styleById(styleId)?.instruments ?? [],
    enhancement: 'balanced',
    aiVoice: 'soft',
    fidelity: 'keep',
    modes: ['own'],
  };
}

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v);

/** Reads saved settings defensively; anything unknown falls back to the defaults. */
export function parseSettings(raw: string | null | undefined): BhajanSettings {
  const base = defaultSettings();
  if (!raw) return base;
  let o: Record<string, unknown>;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return base;
    o = v as Record<string, unknown>;
  } catch {
    return base;
  }
  const styleId = isOneOf(STYLES.map((x) => x.id), o.styleId) ? o.styleId : base.styleId;
  const modes = Array.isArray(o.modes)
    ? (o.modes.filter((m): m is Mode => m === 'own' || m === 'ai') as Mode[])
    : base.modes;
  return {
    styleId,
    autoInstruments: o.autoInstruments !== false,
    instruments: Array.isArray(o.instruments)
      ? o.instruments.filter((i): i is InstrumentId => isOneOf(INSTRUMENT_IDS, i))
      : (styleById(styleId)?.instruments ?? []),
    enhancement: isOneOf(['natural', 'balanced', 'studio'] as const, o.enhancement) ? o.enhancement : 'balanced',
    aiVoice: isOneOf(AI_VOICES, o.aiVoice) ? o.aiVoice : 'soft',
    fidelity: isOneOf(['keep', 'improve', 'new'] as const, o.fidelity) ? o.fidelity : 'keep',
    modes: modes.length ? [...new Set(modes)] : base.modes,
    ...(typeof o.tonicPc === 'number' && Number.isInteger(o.tonicPc) && o.tonicPc >= 0 && o.tonicPc <= 11 ? { tonicPc: o.tonicPc } : {}),
    ...(o.tonicDismissed === true ? { tonicDismissed: true } : {}),
  };
}

/** The instruments that will be requested: the style's own when automatic, else the person's pick. */
export function effectiveInstruments(settings: BhajanSettings): readonly InstrumentId[] {
  return settings.autoInstruments
    ? (styleById(settings.styleId)?.instruments ?? [])
    : settings.instruments;
}
