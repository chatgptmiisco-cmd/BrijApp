import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { envResult } from '@/core/config/env';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { getSupabase } from '@/core/sync/supabase-client';
import { createLogger } from '@/core/telemetry/logger';
import {
  mapAudio, mapComposition, mapDetail, sortCompositions,
  type AudioVariant, type Composition, type CompositionDetail, type LabelledOption,
} from './bhakti-logic';

const log = createLogger('bhakti');

export interface Catalogue {
  categories: LabelledOption[];
  deities: LabelledOption[];
  compositions: Composition[];
}
export type Result<T> = { ok: true; data: T } | { ok: false; reason: 'unavailable' | 'network' };

let draftClient: SupabaseClient | undefined;
let cached: Catalogue | null = null;
/** The last successfully loaded catalogue (lets the detail screen open instantly). */
export const cachedCatalogue = () => cached;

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

export async function fetchCatalogue(): Promise<Result<Catalogue>> {
  const db = bhaktiClient();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    const [cats, deities, comps, audio] = await Promise.all([
      db.from('bhakti_categories').select('id,label,sort_order'),
      db.from('bhakti_deities').select('id,label,sort_order'),
      db.from('bhakti_compositions').select('id,title,category,deity,artwork_path,sort_priority,status,tags'),
      db.from('bhakti_audio_variants').select('id,composition_id,source_kind,voice_type,variant,engine,storage_bucket,storage_path,duration_ms,status,licence,attribution'),
    ]);
    const failed = [cats, deities, comps, audio].find((r) => r.error);
    if (failed?.error) {
      log.warn('catalogue query failed', { code: failed.error.code });
      return { ok: false, reason: 'network' };
    }
    const byComp = new Map<string, AudioVariant[]>();
    for (const r of audio.data ?? []) {
      const a = mapAudio(r);
      byComp.set(a.compositionId, [...(byComp.get(a.compositionId) ?? []), a]);
    }
    cached = {
      categories: opts(cats.data),
      deities: opts(deities.data),
      compositions: sortCompositions((comps.data ?? []).map((r) => mapComposition(r, byComp.get(String(r.id)) ?? []))),
    };
    return { ok: true, data: cached };
  } catch (e) {
    log.warn('catalogue fetch threw', { message: String((e as Error)?.message ?? e) });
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
