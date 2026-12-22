import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { envResult } from '@/core/config/env';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { getSupabase } from '@/core/sync/supabase-client';
import { createLogger } from '@/core/telemetry/logger';
import {
  mapAudio, mapComposition, mapDetail,
  type AudioVariant, type Composition, type CompositionDetail, type LabelledOption,
} from './bhakti-logic';

const log = createLogger('bhakti');

/** The small lookup lists (categories and deities). Loaded once; the prayers and recordings themselves are loaded page by page. */
export interface Lookups {
  categories: LabelledOption[];
  deities: LabelledOption[];
}
/** How many rows one page holds: the library shows 10 at a time and loads the next 10 on scroll. */
export const PAGE_SIZE = 10;
export interface Page<T> { items: T[]; total: number }
/** One recording together with the few facts of its prayer that a list row needs. */
export interface TrackRow {
  audio: AudioVariant;
  comp: { id: string; title: Record<string, string>; deity: string; artworkPath: string | null };
}
/**
 * What a page of the library asks for. `voice` limits recordings to computer voices or human recordings, `sort: 'title'` orders prayers
 * A to Z by their title in `lang`, and `composition` limits recordings to one prayer.
 */
export interface PageFilters { query: string; voice?: 'ai' | 'human'; sort?: 'priority' | 'title'; lang?: string; composition?: string }
export type Result<T> = { ok: true; data: T } | { ok: false; reason: 'unavailable' | 'network' };

let draftClient: SupabaseClient | undefined;
let cached: Lookups | null = null;
/** The lookup lists, once loaded (lets the detail screen label its chips instantly). */
export const cachedLookups = () => cached;

/**
 * The client used for the library. Normally the shared anonymous client, which Row Level Security restricts to PUBLISHED rows.
 * Development/preview builds that carry EXPO_PUBLIC_BHAKTI_PREVIEW_KEY use a separate anonymous client that sends it as a header, so
 * the database also returns DRAFT rows and lets drafts be played. A production build never uses the key (even if it were set).
 */
export function bhaktiClient(): SupabaseClient | undefined {
  const key = (process.env.EXPO_PUBLIC_BHAKTI_PREVIEW_KEY ?? '').trim();
  if (!key || !previewFeaturesEnabled() || !envResult.ok) return getSupabase();
  const { supabaseUrl, supabasePublishableKey } = envResult.env;
  if (!supabaseUrl || !supabasePublishableKey) return getSupabase();
  draftClient ??= createClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { 'x-bhakti-preview': key } },
  });
  return draftClient;
}

const opts = (rows: Record<string, unknown>[] | null): LabelledOption[] =>
  (rows ?? []).map((r) => ({ id: String(r.id), label: (r.label as Record<string, string>) ?? {}, sort: Number(r.sort_order ?? 1000) })).sort((a, b) => a.sort - b.sort);

export async function fetchLookups(): Promise<Result<Lookups>> {
  if (cached) return { ok: true, data: cached };
  const db = bhaktiClient();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    const [cats, deities] = await Promise.all([
      db.from('bhakti_categories').select('id,label,sort_order'),
      db.from('bhakti_deities').select('id,label,sort_order'),
    ]);
    if (cats.error || deities.error) {
      log.warn('lookup query failed', { code: (cats.error ?? deities.error)?.code });
      return { ok: false, reason: 'network' };
    }
    cached = { categories: opts(cats.data), deities: opts(deities.data) };
    return { ok: true, data: cached };
  } catch (e) {
    log.warn('lookup fetch threw', { message: String((e as Error)?.message ?? e) });
    return { ok: false, reason: 'network' };
  }
}

/**
 * The server-side search: a prayer matches when the typed text is inside its title in any language, inside its id, or equals one of its
 * alias tags. Characters that PostgREST treats as syntax are removed from the typed text first. null = no search text.
 */
export function searchClause(query: string): string | null {
  const s = query.trim().replace(/[,()*%\\:"{}]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  const like = `*${s}*`;
  return [
    ...['en', 'hi', 'gu', 'hinglish'].map((l) => `title->>${l}.ilike.${like}`),
    `id.ilike.*${s.replace(/ /g, '-')}*`,
    `tags.cs.{"${s}"}`,
    `tags.cs.{"${s.toLowerCase()}"}`,
  ].join(',');
}

const compFields = 'id,title,category,deity,artwork_path,sort_priority,status,tags';

/** One page of prayers (no audio information), already filtered and ordered by the server. */
export async function fetchPrayersPage(f: PageFilters, offset: number): Promise<Result<Page<Composition>>> {
  const db = bhaktiClient();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    let q = db.from('bhakti_compositions').select(compFields, { count: 'exact' });
    const or = searchClause(f.query);
    if (or) q = q.or(or);
    const lang = ['en', 'hi', 'gu', 'hinglish'].includes(f.lang ?? '') ? f.lang : 'en';
    const ordered = f.sort === 'title' ? q.order(`title->>${lang}`) : q.order('sort_priority');
    const { data, error, count } = await ordered.order('id').range(offset, offset + PAGE_SIZE - 1);
    if (error) return { ok: false, reason: 'network' };
    return { ok: true, data: { items: (data ?? []).map((r) => mapComposition(r, [])), total: count ?? offset + (data?.length ?? 0) } };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/** One page of recordings (computer voices before human ones when both are asked for), each with the facts of its prayer. */
export async function fetchTracksPage(f: PageFilters, offset: number): Promise<Result<Page<TrackRow>>> {
  const db = bhaktiClient();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    const cols = 'id,composition_id,source_kind,voice_type,variant,engine,storage_bucket,storage_path,duration_ms,status,licence,attribution';
    let q = db
      .from('bhakti_audio_variants')
      .select(`${cols},bhakti_compositions!inner(id,title,deity,category,artwork_path,sort_priority)`, { count: 'exact' });
    if (f.voice === 'ai') q = q.eq('source_kind', 'ai_generated');
    if (f.voice === 'human') q = q.neq('source_kind', 'ai_generated');
    if (f.composition) q = q.eq('composition_id', f.composition);
    const or = searchClause(f.query);
    if (or) q = q.or(or, { referencedTable: 'bhakti_compositions' });
    const { data, error, count } = await q
      .order('source_kind')
      .order('sort_priority', { referencedTable: 'bhakti_compositions' })
      .order('composition_id')
      .order('variant')
      .order('voice_type')
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) return { ok: false, reason: 'network' };
    const items = (data ?? []).map((r: Record<string, unknown>) => {
      const raw = r.bhakti_compositions as Record<string, unknown> | Record<string, unknown>[];
      const c = (Array.isArray(raw) ? raw[0] : raw) ?? {};
      return {
        audio: mapAudio(r),
        comp: { id: String(c.id), title: (c.title as Record<string, string>) ?? {}, deity: String(c.deity), artworkPath: (c.artwork_path as string | null) ?? null },
      };
    });
    return { ok: true, data: { items, total: count ?? offset + items.length } };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/** One prayer's own facts (title, category, deity, artwork), without its audio. null data = not found. */
export async function fetchComposition(id: string): Promise<Result<Composition | null>> {
  const db = bhaktiClient();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    const { data, error } = await db.from('bhakti_compositions').select(compFields).eq('id', id).maybeSingle();
    if (error) return { ok: false, reason: 'network' };
    return { ok: true, data: data ? mapComposition(data, []) : null };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function fetchDetail(id: string): Promise<Result<CompositionDetail>> {
  const db = bhaktiClient();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    const { data, error } = await db
      .from('bhakti_compositions')
      .select('description,text_original,transliteration,meaning,text_verified,source_status,traditional_source,tags,bhakti_deities(artwork_credit)')
      .eq('id', id)
      .maybeSingle();
    if (error) return { ok: false, reason: 'network' };
    return { ok: true, data: mapDetail(data) };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/** A playable URL: public bucket -> public URL; private draft bucket -> short-lived signed URL (only works with the preview key). null = cannot be played. */
export async function audioUrl(v: AudioVariant): Promise<string | null> {
  const db = bhaktiClient();
  if (!db) return null;
  try {
    if (v.bucket === 'bhakti-audio-public') return db.storage.from(v.bucket).getPublicUrl(v.path).data.publicUrl;
    const { data, error } = await db.storage.from(v.bucket).createSignedUrl(v.path, 3600);
    return error ? null : (data?.signedUrl ?? null);
  } catch {
    return null;
  }
}

/** Public artwork URL, or null when the composition has no artwork. */
export function artworkUrl(path: string | null): string | null {
  const db = bhaktiClient();
  if (!db || !path) return null;
  return db.storage.from('bhakti-artwork').getPublicUrl(path).data.publicUrl;
}
