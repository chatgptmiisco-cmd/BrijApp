/**
 * Bhakti Sangrah: pure data shapes and helpers (no React, no network), so they can be unit-tested.
 * The data itself always comes from Supabase (see bhakti-api.ts); nothing here is a hardcoded catalogue.
 */
export type LabelMap = Record<string, string>;

export interface LabelledOption { id: string; label: LabelMap; sort: number }

export type AudioKind = 'voice' | 'music' | 'single' | 'continuous' | 'original';

export interface AudioVariant {
  id: string;
  compositionId: string;
  sourceKind: 'ai_generated' | 'human_original' | 'human_processed';
  voiceType: 'male' | 'female' | 'human' | 'mixed';
  variant: string;
  engine: string | null;
  bucket: string;
  path: string;
  durationMs: number;
  status: 'draft' | 'review' | 'published';
  licence: string;
  attribution: string | null;
}

export interface Composition {
  id: string;
  title: LabelMap;
  category: string;
  deity: string;
  artworkPath: string | null;
  sortPriority: number;
  status: 'draft' | 'review' | 'published';
  /** Alternative names (search aliases from merged duplicates). Tags starting with 'kind:' classify the entry and are not names. */
  aliases: string[];
  audio: AudioVariant[];
}

export interface CompositionDetail {
  description: LabelMap;
  textOriginal: string | null;
  transliteration: string | null;
  meaning: LabelMap | null;
  textVerified: boolean;
  sourceStatus: string;
  traditionalSource: string | null;
  /** True when the meaning is an unreviewed explanation (marked by the importer). */
  meaningUnreviewed: boolean;
  /** Attribution text of the shared deity artwork, if it requires one. */
  artworkCredit: string | null;
  /** What kind of entry this is when it is not a full prayer text: 'naam_unit' | 'generic_collection' | 'instrumental_or_silent' (from a 'kind:' tag). */
  entryKind: string | null;
}

/** The text in the reader's language, else English, else Hindi, else any other; null if nothing exists. */
export function localized(map: LabelMap | null | undefined, lang: string): string | null {
  if (!map) return null;
  for (const k of [lang, 'en', 'hi', 'hinglish', 'gu']) if (map[k]) return map[k];
  const any = Object.entries(map).find(([k, v]) => !k.startsWith('_') && Boolean(v))?.[1];
  return any ?? null;
}

const fold = (s: string) => s.toLowerCase().normalize('NFC');

export interface Filters { query: string; category: string | 'all'; deity: string | 'all' }

/** Search matches the title in every language (so a Hindi query finds an English-titled row and the other way round). */
export function filterCompositions(list: readonly Composition[], f: Filters): Composition[] {
  const q = fold(f.query.trim());
  return list.filter((c) => {
    if (f.category !== 'all' && c.category !== f.category) return false;
    if (f.deity !== 'all' && c.deity !== f.deity) return false;
    if (!q) return true;
    return Object.values(c.title).some((t) => fold(t).includes(q)) || c.aliases.some((a) => fold(a).includes(q)) || fold(c.id.replace(/-/g, ' ')).includes(q);
  });
}

export function sortCompositions(list: readonly Composition[]): Composition[] {
  return [...list].sort((a, b) => a.sortPriority - b.sortPriority || a.id.localeCompare(b.id));
}

/** Counts per option id over the list, ignoring that option's own filter dimension. */
export function countBy(list: readonly Composition[], key: 'category' | 'deity'): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of list) out[c[key]] = (out[c[key]] ?? 0) + 1;
  return out;
}

export function audioKind(variant: string): AudioKind {
  if (variant.startsWith('original')) return 'original';
  if (variant.startsWith('jaap-single')) return 'single';
  if (variant.startsWith('jaap-loop') || variant.startsWith('continuous')) return 'continuous';
  if (variant.startsWith('musical')) return 'music';
  return 'voice';
}

const KIND_ORDER: Record<AudioKind, number> = { voice: 0, music: 1, single: 2, continuous: 3, original: 4 };

/** Published first, then voice-only, with-music, single repetition, continuous; stable by id. */
export function sortAudio(list: readonly AudioVariant[]): AudioVariant[] {
  const rank = (a: AudioVariant) => (a.status === 'published' ? 0 : 1) * 10 + KIND_ORDER[audioKind(a.variant)];
  return [...list].sort((a, b) => rank(a) - rank(b) || a.voiceType.localeCompare(b.voiceType) || a.id.localeCompare(b.id));
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** Row mapping from the database (snake_case) to the app shapes; tolerant of nulls and unexpected values. */
export function mapComposition(r: Record<string, unknown>, audio: AudioVariant[]): Composition {
  return {
    id: String(r.id),
    title: (r.title as LabelMap) ?? {},
    category: String(r.category),
    deity: String(r.deity),
    artworkPath: (r.artwork_path as string | null) ?? null,
    sortPriority: Number(r.sort_priority ?? 1000),
    status: (r.status as Composition['status']) ?? 'draft',
    aliases: Array.isArray(r.tags) ? (r.tags as unknown[]).filter((t): t is string => typeof t === 'string' && !t.startsWith('kind:')) : [],
    audio: sortAudio(audio),
  };
}

export function mapAudio(r: Record<string, unknown>): AudioVariant {
  return {
    id: String(r.id),
    compositionId: String(r.composition_id),
    sourceKind: r.source_kind as AudioVariant['sourceKind'],
    voiceType: r.voice_type as AudioVariant['voiceType'],
    variant: String(r.variant),
    engine: (r.engine as string | null) ?? null,
    bucket: String(r.storage_bucket),
    path: String(r.storage_path),
    durationMs: Number(r.duration_ms ?? 0),
    status: (r.status as AudioVariant['status']) ?? 'draft',
    licence: String(r.licence ?? ''),
    attribution: (r.attribution as string | null) ?? null,
  };
}

export function mapDetail(r: Record<string, unknown> | null): CompositionDetail {
  return {
    description: ((r?.description as LabelMap) ?? {}),
    textOriginal: (r?.text_original as string | null) ?? null,
    transliteration: (r?.transliteration as string | null) ?? null,
    meaning: (r?.meaning as LabelMap | null) ?? null,
    textVerified: Boolean(r?.text_verified),
    sourceStatus: String(r?.source_status ?? 'to_verify'),
    traditionalSource: (r?.traditional_source as string | null) ?? null,
    entryKind: (Array.isArray(r?.tags) ? ((r?.tags as unknown[]).find((t) => typeof t === 'string' && t.startsWith('kind:')) as string | undefined)?.slice(5) : undefined) ?? null,
    meaningUnreviewed: Boolean((r?.meaning as LabelMap | null)?._review),
    artworkCredit: ((r?.bhakti_deities as { artwork_credit?: { attribution?: string } | null } | null)?.artwork_credit?.attribution) ?? null,
  };
}

/** The letter a prayer is filed under in the A to Z list: the first letter of its title in the reader's language ('#' if it has none). */
export function letterOf(c: Pick<Composition, 'title'>, lang: string): string {
  const title = c.title[lang]?.trim();
  return title ? title.charAt(0).toUpperCase() : '#';
}

export interface WordPair { word: string; transliteration: string | null }

/**
 * The prayer split into its words, each with its transliteration when the transliteration has exactly as many words
 * (punctuation marks such as । ॥ | || do not count). When the two do not line up, no word is paired, so nothing is shown wrongly.
 */
export function wordPairs(text: string | null, transliteration: string | null): WordPair[] {
  const words = (text ?? '').split(/\s+/).filter((w) => /[\p{L}\p{M}]/u.test(w));
  const latin = (transliteration ?? '').split(/\s+/).filter((w) => /\p{L}/u.test(w));
  const paired = latin.length === words.length;
  return words.map((word, i) => ({ word, transliteration: paired ? (latin[i] ?? null) : null }));
}
