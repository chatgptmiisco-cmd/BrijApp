import { identityRepository } from '@/core/identity/identity-repository';
import { cloudClientFor } from '@/core/sync/cloud-sync';
import { getSupabase } from '@/core/sync/supabase-client';
import { createLogger } from '@/core/telemetry/logger';
import {
  mapCard, mapDetail, searchParams, type OrgCard, type OrgDetail, type SearchFilters,
} from './seva-logic';

const log = createLogger('seva');

export type Result<T> = { ok: true; data: T } | { ok: false; reason: 'unavailable' | 'network' | 'signed-out' | 'denied' };

const fail = (e: { code?: string; message?: string; status?: number } | null | undefined, op: string): Result<never> => {
  log.warn('seva call failed', { op, code: e?.code });
  if (e?.code === '42501' || e?.code === '28000' || e?.status === 401 || e?.status === 403) return { ok: false, reason: 'denied' };
  return { ok: false, reason: 'network' };
};

/** Public reads use the shared anonymous client (Row Level Security shows only public organisations). */
export async function searchOrgs(f: SearchFilters, offset: number, limit?: number): Promise<Result<OrgCard[]>> {
  const db = getSupabase();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    const { data, error } = await db.rpc('seva_search', searchParams(f, offset, limit));
    if (error) return fail(error, 'search');
    return { ok: true, data: ((data ?? []) as Record<string, unknown>[]).map(mapCard) };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export interface Facet { readonly name: string; readonly n: number }

export async function fetchFacets(level: 'state' | 'district' | 'city', state: string | null, district: string | null): Promise<Result<Facet[]>> {
  const db = getSupabase();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    const { data, error } = await db.rpc('seva_facets', { p_level: level, p_country: 'IN', p_state: state, p_district: district });
    if (error) return fail(error, 'facets');
    return { ok: true, data: ((data ?? []) as { name: string; n: number }[]).map((r) => ({ name: r.name, n: Number(r.n) })) };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function fetchOrg(id: string): Promise<Result<OrgDetail | null>> {
  const db = getSupabase();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    const { data, error } = await db.from('seva_orgs').select('*').eq('id', id).maybeSingle();
    if (error) return fail(error, 'org');
    return { ok: true, data: data ? mapDetail(data as Record<string, unknown>) : null };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/* ---------------------------------------------------------------- signed-in calls */

async function authed(): Promise<{ db: NonNullable<ReturnType<typeof getSupabase>>; userId: string } | Result<never>> {
  const owner = await identityRepository.ensureActiveOwner();
  if (owner.kind !== 'account') return { ok: false, reason: 'signed-out' };
  const db = await cloudClientFor(owner.id);
  return db ? { db, userId: owner.id } : { ok: false, reason: 'signed-out' };
}
const isFail = (x: unknown): x is Result<never> => typeof x === 'object' && x !== null && 'ok' in x;

export async function myOrgIds(): Promise<Result<string[]>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { data, error } = await a.db.from('seva_org_managers').select('org_id').eq('user_id', a.userId);
  if (error) return fail(error, 'managers');
  return { ok: true, data: (data ?? []).map((r) => String((r as { org_id: string }).org_id)) };
}

export async function amAdmin(): Promise<boolean> {
  const a = await authed();
  if (isFail(a)) return false;
  const { data } = await a.db.from('seva_admins').select('user_id').eq('user_id', a.userId).maybeSingle();
  return !!data;
}

export interface MyApplication { id: string; kind: 'register' | 'claim'; orgId: string | null; name: string; status: 'submitted' | 'approved' | 'rejected'; createdAt: string; city: string; reviewerNote: string | null }

export async function myApplications(): Promise<Result<MyApplication[]>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { data, error } = await a.db.from('seva_applications').select('id,kind,org_id,payload,status,created_at,reviewer_note').eq('user_id', a.userId).order('created_at', { ascending: false }).limit(20);
  if (error) return fail(error, 'applications');
  return {
    ok: true,
    data: (data ?? []).map((r) => {
      const x = r as { id: string; kind: 'register' | 'claim'; org_id: string | null; payload: { name?: string; city?: string }; status: MyApplication['status']; created_at: string; reviewer_note: string | null };
      return { id: x.id, kind: x.kind, orgId: x.org_id, name: x.payload?.name ?? '', status: x.status, createdAt: x.created_at, city: x.payload?.city ?? '', reviewerNote: x.reviewer_note && x.reviewer_note.trim() !== '' ? x.reviewer_note.trim() : null };
    }),
  };
}

export interface PickedFile { uri: string; name: string; mime: string }

/** Uploads to the applicant's own folder of the PRIVATE document bucket; returns the stored path. */
export async function uploadDocument(file: PickedFile): Promise<Result<string>> {
  const a = await authed();
  if (isFail(a)) return a;
  const safe = file.name.replace(/[^\w.-]+/g, '_').slice(-60);
  const path = `${a.userId}/${Date.now()}_${safe}`;
  try {
    const bytes = await (await fetch(file.uri)).arrayBuffer();
    const { error } = await a.db.storage.from('seva-docs').upload(path, bytes, { contentType: file.mime, upsert: false });
    if (error) return fail({ message: error.message }, 'upload-doc');
    return { ok: true, data: path };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/** Uploads a logo or photograph to the public media bucket (own folder) and returns its public URL. */
export async function uploadMedia(file: PickedFile): Promise<Result<string>> {
  const a = await authed();
  if (isFail(a)) return a;
  const safe = file.name.replace(/[^\w.-]+/g, '_').slice(-60);
  const path = `${a.userId}/${Date.now()}_${safe}`;
  try {
    const bytes = await (await fetch(file.uri)).arrayBuffer();
    const { error } = await a.db.storage.from('seva-media').upload(path, bytes, { contentType: file.mime, upsert: false });
    if (error) return fail({ message: error.message }, 'upload-media');
    return { ok: true, data: a.db.storage.from('seva-media').getPublicUrl(path).data.publicUrl };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export async function submitApplication(kind: 'register' | 'claim', orgId: string | null, payload: Record<string, unknown>, documents: string[], note: string): Promise<Result<string>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { data, error } = await a.db.rpc('seva_submit_application', { p_kind: kind, p_org: orgId, p_payload: payload, p_documents: documents, p_note: note.trim() || null });
  if (error) return fail(error, 'submit');
  return { ok: true, data: String(data) };
}

export async function updateOrg(orgId: string, patch: Record<string, unknown>): Promise<Result<'saved' | 'review' | 'saved_and_review'>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { data, error } = await a.db.rpc('seva_update_org', { p_org: orgId, p_patch: patch });
  if (error) return fail(error, 'update');
  return { ok: true, data: data as 'saved' | 'review' | 'saved_and_review' };
}

export async function reportOrg(orgId: string, reason: string, note: string): Promise<Result<true>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { error } = await a.db.rpc('seva_report_org', { p_org: orgId, p_reason: reason, p_note: note.trim() || null });
  if (error) return fail(error, 'report');
  return { ok: true, data: true };
}

/* ---------------------------------------------------------------- admin (server checks is_seva_admin on every call) */

export interface AdminApplication { id: string; kind: 'register' | 'claim'; orgId: string | null; orgName: string | null; payload: Record<string, unknown>; documents: string[]; note: string | null; createdAt: string }
export interface AdminChange { id: string; orgId: string; patch: Record<string, unknown>; createdAt: string }
export interface AdminReport { id: string; orgId: string; reason: string; note: string | null; createdAt: string }

/** One page of a moderation queue; a backlog can outgrow a single fetch, so each kind pages independently. */
export const ADMIN_QUEUE_PAGE_SIZE = 10;

type Authed = { db: NonNullable<ReturnType<typeof getSupabase>>; userId: string };

async function orgNamesFor(a: Authed, ids: readonly string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = [...new Set(ids)];
  if (unique.length === 0) return names;
  const { data } = await a.db.from('seva_orgs').select('id,name').in('id', unique);
  for (const r of data ?? []) names.set((r as { id: string }).id, (r as { name: string }).name);
  return names;
}

export async function adminApplications(offset = 0, limit: number = ADMIN_QUEUE_PAGE_SIZE): Promise<Result<AdminApplication[]>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { data, error } = await a.db
    .from('seva_applications')
    .select('id,kind,org_id,payload,documents,applicant_note,created_at')
    .eq('status', 'submitted')
    .order('created_at')
    .range(offset, offset + limit - 1);
  if (error) return fail(error, 'queue-applications');
  const names = await orgNamesFor(a, (data ?? []).map((r) => (r as { org_id: string | null }).org_id).filter((x): x is string => !!x));
  return {
    ok: true,
    data: (data ?? []).map((r) => {
      const x = r as { id: string; kind: 'register' | 'claim'; org_id: string | null; payload: Record<string, unknown>; documents: string[]; applicant_note: string | null; created_at: string };
      return { id: x.id, kind: x.kind, orgId: x.org_id, orgName: x.org_id ? names.get(x.org_id) ?? null : null, payload: x.payload ?? {}, documents: x.documents ?? [], note: x.applicant_note, createdAt: x.created_at };
    }),
  };
}

export async function adminChanges(offset = 0, limit: number = ADMIN_QUEUE_PAGE_SIZE): Promise<Result<AdminChange[]>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { data, error } = await a.db
    .from('seva_org_changes')
    .select('id,org_id,patch,created_at')
    .eq('status', 'submitted')
    .order('created_at')
    .range(offset, offset + limit - 1);
  if (error) return fail(error, 'queue-changes');
  return {
    ok: true,
    data: (data ?? []).map((r) => {
      const x = r as { id: string; org_id: string; patch: Record<string, unknown>; created_at: string };
      return { id: x.id, orgId: x.org_id, patch: x.patch, createdAt: x.created_at };
    }),
  };
}

export async function adminReports(offset = 0, limit: number = ADMIN_QUEUE_PAGE_SIZE): Promise<Result<AdminReport[]>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { data, error } = await a.db
    .from('seva_reports')
    .select('id,org_id,reason,note,created_at')
    .eq('status', 'open')
    .order('created_at')
    .range(offset, offset + limit - 1);
  if (error) return fail(error, 'queue-reports');
  return {
    ok: true,
    data: (data ?? []).map((r) => {
      const x = r as { id: string; org_id: string; reason: string; note: string | null; created_at: string };
      return { id: x.id, orgId: x.org_id, reason: x.reason, note: x.note, createdAt: x.created_at };
    }),
  };
}

/** A 10-minute signed link a reviewer can open to view one private document. */
export async function documentLink(path: string): Promise<Result<string>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { data, error } = await a.db.storage.from('seva-docs').createSignedUrl(path, 600);
  if (error || !data) return fail({ message: error?.message }, 'doc-link');
  return { ok: true, data: data.signedUrl };
}

async function adminRpc(fn: string, args: Record<string, unknown>): Promise<Result<true>> {
  const a = await authed();
  if (isFail(a)) return a;
  const { error } = await a.db.rpc(fn, args);
  if (error) return fail(error, fn);
  return { ok: true, data: true };
}
export const reviewApplication = (id: string, approve: boolean, note: string) => adminRpc('seva_admin_review_application', { p_id: id, p_approve: approve, p_note: note.trim() || null });
export const reviewChange = (id: string, approve: boolean) => adminRpc('seva_admin_review_change', { p_id: id, p_approve: approve });
export const setOrgStatus = (org: string, status: 'listed' | 'pending' | 'verified' | 'rejected' | 'suspended') => adminRpc('seva_admin_set_status', { p_org: org, p_status: status });
export const mergeOrgs = (duplicate: string, into: string) => adminRpc('seva_admin_merge', { p_duplicate: duplicate, p_into: into });
export const resolveReport = (id: string, status: 'resolved' | 'dismissed') => adminRpc('seva_admin_resolve_report', { p_id: id, p_status: status });
